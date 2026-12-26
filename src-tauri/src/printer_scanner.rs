use crate::shop_fs::{
    ensure_safe_child_path, get_or_create_walk_in, guess_mime, init_workspace_dirs,
    read_json_or_default, recalc_entry_stats, resolve_workspace_root, sanitize_windows_segment,
    save_customer_record_in, sha256_hex, sort_records, strip_extended_prefix, write_json_atomic,
    CustomerIndexEntry, CustomerProfile, CustomerRecord, CUSTOMERS_DIR_NAME, CUSTOMERS_INDEX_FILE,
};
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use chrono::{DateTime, Local, Utc};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::AppHandle;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

const SCAN_CONFIG_FILE: &str = "scan-config.json";
const PRINT_TOKENS_FILE: &str = "print-tokens.json";
const SCANS_DIR_NAME: &str = "Scans";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowsPrinterInfo {
    pub name: String,
    pub driver_name: String,
    pub port_name: String,
    pub brand: String,
    pub is_generic_driver: bool,
    pub is_default: bool,
    pub printer_status: String,
    pub job_count: u32,
    pub shared: bool,
    pub official_driver_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PrinterQueueJob {
    pub id: u32,
    pub printer_name: String,
    pub document_name: String,
    pub user_name: String,
    pub job_status: String,
    pub total_pages: u32,
    pub pages_printed: u32,
    pub size_bytes: u64,
    pub submitted_time: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowsScannerInfo {
    pub id: String,
    pub name: String,
    pub manufacturer: String,
    pub brand: String,
    pub description: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanConfig {
    pub watch_folders: Vec<String>,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScannedFileEntry {
    pub file_name: String,
    pub full_path: String,
    pub folder_source: String,
    pub mime_type: String,
    pub size_bytes: u64,
    pub modified_at: String,
    pub modified_epoch_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PrintTokenEntry {
    pub id: String,
    pub token_number: String,
    pub token_seq: u32,
    pub token_date: String,
    pub status: String, // "awaiting_customer" | "awaiting_shopkeeper" | "printing" | "printed" | "handed_over" | "dismissed"
    pub customer_id: String,
    pub customer_name: String,
    pub customer_phone: String,
    pub file_name: String,
    pub file_path: String,
    pub printer_name: String,
    pub copies: u32,
    pub summary: String,
    pub source: String, // "whatsapp" | "direct" | "scanner" | "portal"
    #[serde(default)]
    pub whatsapp_job_id: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PrintTokenStore {
    pub current_date: String,
    pub last_seq: u32,
    pub tokens: Vec<PrintTokenEntry>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PortalUploadFileInput {
    pub file_name: String,
    pub base64_data: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PortalStagingPackResult {
    pub pack_folder_path: String,
    pub summary_path: String,
    pub saved_files: Vec<String>,
}

pub fn detect_printer_brand(name: &str, driver_name: &str) -> (String, bool, String) {
    let combined = format!("{} {}", name, driver_name).to_ascii_lowercase();
    let driver_lc = driver_name.to_ascii_lowercase();

    let (brand, url) = if combined.contains("toshiba") || combined.contains("e-studio") {
        (
            "Toshiba",
            "https://business.toshiba.com/support-downloads",
        )
    } else if combined.contains("epson") {
        ("Epson", "https://epson.com/Support/sl/s")
    } else if combined.contains("canon") {
        ("Canon", "https://www.usa.canon.com/support")
    } else if combined.contains("hewlett") || combined.contains("hp ") || combined.starts_with("hp") || combined.contains("laserjet") || combined.contains("deskjet") {
        ("HP", "https://support.hp.com/drivers")
    } else if combined.contains("brother") {
        ("Brother", "https://support.brother.com/g/b/countrytop.aspx")
    } else if combined.contains("ricoh") || combined.contains("aficio") {
        ("Ricoh", "https://support.ricoh.com/bb/html/dr_ut_e/rc3/model/index.htm")
    } else if combined.contains("kyocera") {
        ("Kyocera", "https://www.kyoceradocumentsolutions.com/support/")
    } else if combined.contains("samsung") {
        ("Samsung", "https://support.hp.com/drivers/printers")
    } else if combined.contains("microsoft") || combined.contains("pdf") || combined.contains("xps") || combined.contains("onenote") {
        ("Microsoft", "https://support.microsoft.com/windows")
    } else {
        ("Generic", "https://support.microsoft.com/windows")
    };

    let is_generic = driver_lc.contains("ipp class")
        || driver_lc.contains("generic")
        || driver_lc.contains("universal print")
        || driver_lc.contains("microsoft enhanced")
        || (brand != "Microsoft" && (driver_lc.contains("class driver") || driver_lc.trim().is_empty()));

    (brand.to_string(), is_generic, url.to_string())
}

#[cfg(target_os = "windows")]
fn run_hidden_powershell(script: &str) -> Result<String, String> {
    let mut cmd = Command::new("powershell.exe");
    cmd.args([
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        script,
    ]);
    cmd.creation_flags(CREATE_NO_WINDOW);
    let output = cmd
        .output()
        .map_err(|e| format!("Failed to invoke Windows PowerShell: {e}"))?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if stderr.is_empty() {
            "PowerShell command failed".to_string()
        } else {
            stderr
        });
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

#[cfg(not(target_os = "windows"))]
fn run_hidden_powershell(_script: &str) -> Result<String, String> {
    Err("Windows printer/scanner automation is only available on Windows.".to_string())
}

fn ps_quote(raw: &str) -> String {
    format!("'{}'", raw.replace('\'', "''"))
}

fn parse_json_array_or_single<T: for<'de> Deserialize<'de>>(raw: &str) -> Vec<T> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed == "null" {
        return Vec::new();
    }
    if let Ok(list) = serde_json::from_str::<Vec<T>>(trimmed) {
        return list;
    }
    if let Ok(single) = serde_json::from_str::<T>(trimmed) {
        return vec![single];
    }
    Vec::new()
}

#[derive(Debug, Deserialize)]
struct RawPrinterJson {
    #[serde(rename = "Name", default)]
    name: String,
    #[serde(rename = "DriverName", default)]
    driver_name: String,
    #[serde(rename = "PortName", default)]
    port_name: String,
    #[serde(rename = "PrinterStatus", default)]
    printer_status: serde_json::Value,
    #[serde(rename = "JobCount", default)]
    job_count: u32,
    #[serde(rename = "Shared", default)]
    shared: bool,
    #[serde(rename = "IsDefault", default)]
    is_default: bool,
}

fn map_printer_status(val: &serde_json::Value) -> String {
    if let Some(s) = val.as_str() {
        return s.to_string();
    }
    match val.as_u64() {
        Some(0) => "Ready".to_string(),
        Some(1) => "Paused".to_string(),
        Some(2) => "Error".to_string(),
        Some(3) => "Pending Deletion".to_string(),
        Some(4) => "Paper Jam".to_string(),
        Some(5) => "Paper Out".to_string(),
        Some(6) => "Manual Feed".to_string(),
        Some(7) => "Paper Problem".to_string(),
        Some(8) => "Offline".to_string(),
        Some(9) => "Printing".to_string(),
        _ => "Normal".to_string(),
    }
}

#[tauri::command]
pub fn list_windows_printers() -> Result<Vec<WindowsPrinterInfo>, String> {
    let script = r#"
$defaultName = ''
try {
  $defaultName = (Get-CimInstance Win32_Printer -Filter "Default = TRUE" -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Name)
} catch {}
$items = @(Get-Printer -ErrorAction SilentlyContinue | ForEach-Object {
  [PSCustomObject]@{
    Name = [string]$_.Name
    DriverName = [string]$_.DriverName
    PortName = [string]$_.PortName
    PrinterStatus = [string]$_.PrinterStatus
    JobCount = [int]($_.JobCount)
    Shared = [bool]$_.Shared
    IsDefault = ($_.Name -eq $defaultName)
  }
})
$items | ConvertTo-Json -Compress -Depth 3
"#;

    let raw = run_hidden_powershell(script)?;
    let parsed: Vec<RawPrinterJson> = parse_json_array_or_single(&raw);
    let mut printers: Vec<WindowsPrinterInfo> = parsed
        .into_iter()
        .filter(|p| !p.name.trim().is_empty())
        .map(|p| {
            let (brand, is_generic_driver, official_driver_url) =
                detect_printer_brand(&p.name, &p.driver_name);
            WindowsPrinterInfo {
                name: p.name,
                driver_name: p.driver_name,
                port_name: p.port_name,
                brand,
                is_generic_driver,
                is_default: p.is_default,
                printer_status: map_printer_status(&p.printer_status),
                job_count: p.job_count,
                shared: p.shared,
                official_driver_url,
            }
        })
        .collect();

    printers.sort_by(|a, b| b.is_default.cmp(&a.is_default).then_with(|| a.name.cmp(&b.name)));
    Ok(printers)
}

#[derive(Debug, Deserialize)]
struct RawPrintJobJson {
    #[serde(rename = "Id", default)]
    id: u32,
    #[serde(rename = "PrinterName", default)]
    printer_name: String,
    #[serde(rename = "DocumentName", default)]
    document_name: String,
    #[serde(rename = "UserName", default)]
    user_name: String,
    #[serde(rename = "JobStatus", default)]
    job_status: serde_json::Value,
    #[serde(rename = "TotalPages", default)]
    total_pages: u32,
    #[serde(rename = "PagesPrinted", default)]
    pages_printed: u32,
    #[serde(rename = "Size", default)]
    size: u64,
    #[serde(rename = "SubmittedTime", default)]
    submitted_time: String,
}

#[tauri::command]
pub fn get_printer_queue_jobs(printer_name: Option<String>) -> Result<Vec<PrinterQueueJob>, String> {
    let filter = match printer_name.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        Some(name) => format!("Get-PrintJob -PrinterName {} -ErrorAction SilentlyContinue", ps_quote(name)),
        None => "Get-Printer -ErrorAction SilentlyContinue | ForEach-Object { Get-PrintJob -PrinterName $_.Name -ErrorAction SilentlyContinue }".to_string(),
    };
    let script = format!(
        r#"
$jobs = @({filter} | ForEach-Object {{
  [PSCustomObject]@{{
    Id = [int]$_.Id
    PrinterName = [string]$_.PrinterName
    DocumentName = [string]$_.DocumentName
    UserName = [string]$_.UserName
    JobStatus = [string]$_.JobStatus
    TotalPages = [int]$_.TotalPages
    PagesPrinted = [int]$_.PagesPrinted
    Size = [long]$_.Size
    SubmittedTime = if ($_.SubmittedTime) {{ $_.SubmittedTime.ToString('o') }} else {{ '' }}
  }}
}})
$jobs | ConvertTo-Json -Compress -Depth 3
"#
    );
    let raw = run_hidden_powershell(&script)?;
    let parsed: Vec<RawPrintJobJson> = parse_json_array_or_single(&raw);
    Ok(parsed
        .into_iter()
        .map(|j| PrinterQueueJob {
            id: j.id,
            printer_name: j.printer_name,
            document_name: j.document_name,
            user_name: j.user_name,
            job_status: j.job_status.as_str().unwrap_or("Queued").to_string(),
            total_pages: j.total_pages,
            pages_printed: j.pages_printed,
            size_bytes: j.size,
            submitted_time: j.submitted_time,
        })
        .collect())
}

#[tauri::command]
pub fn open_windows_printer_settings() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "start", "", "ms-settings:printers"])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Failed to open Windows printer settings: {e}"))?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("Only available on Windows.".to_string())
    }
}

/// Sends an UNMODIFIED file directly to the selected Windows printer.
/// Token numbers are NEVER stamped or written onto customer documents.
#[tauri::command]
pub fn direct_print_file(
    file_path: String,
    printer_name: Option<String>,
    copies: Option<u32>,
) -> Result<String, String> {
    let clean_path = strip_extended_prefix(Path::new(file_path.trim()));
    if !clean_path.exists() {
        return Err(format!("File not found for printing: {}", clean_path.display()));
    }

    let copy_count = copies.unwrap_or(1).clamp(1, 50);
    let ext = clean_path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let target_printer = printer_name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);

    let is_image = matches!(ext.as_str(), "jpg" | "jpeg" | "png" | "bmp" | "webp" | "tif" | "tiff");

    #[cfg(target_os = "windows")]
    {
        for _ in 0..copy_count {
            if is_image {
                let resolved_printer = match &target_printer {
                    Some(p) => p.clone(),
                    None => {
                        let def_raw = run_hidden_powershell(
                            "(Get-CimInstance Win32_Printer -Filter 'Default = TRUE' -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Name)",
                        )
                        .unwrap_or_default();
                        def_raw.trim().to_string()
                    }
                };
                if resolved_printer.is_empty() {
                    let ps = format!(
                        "Start-Process -FilePath {} -Verb Print -WindowStyle Hidden",
                        ps_quote(&clean_path.to_string_lossy())
                    );
                    run_hidden_powershell(&ps)?;
                } else {
                    let arg = format!(
                        "shimgvw.dll,ImageView_PrintTo \"{}\" \"{}\"",
                        clean_path.to_string_lossy(),
                        resolved_printer
                    );
                    let mut cmd = Command::new("rundll32.exe");
                    cmd.arg("shimgvw.dll,ImageView_PrintTo")
                        .arg(clean_path.as_os_str())
                        .arg(&resolved_printer)
                        .creation_flags(CREATE_NO_WINDOW);
                    cmd.spawn()
                        .map_err(|e| format!("Failed to dispatch image print ({arg}): {e}"))?;
                }
            } else {
                let ps = match &target_printer {
                    Some(p) => format!(
                        r#"
$path = {path}
$printer = {printer}
try {{
  Start-Process -FilePath $path -Verb PrintTo -ArgumentList ('"' + $printer + '"') -WindowStyle Hidden -ErrorAction Stop
}} catch {{
  Start-Process -FilePath $path -Verb Print -WindowStyle Hidden -ErrorAction Stop
}}
"#,
                        path = ps_quote(&clean_path.to_string_lossy()),
                        printer = ps_quote(p)
                    ),
                    None => format!(
                        "Start-Process -FilePath {} -Verb Print -WindowStyle Hidden -ErrorAction Stop",
                        ps_quote(&clean_path.to_string_lossy())
                    ),
                };
                run_hidden_powershell(&ps)?;
            }
            if copy_count > 1 {
                std::thread::sleep(std::time::Duration::from_millis(350));
            }
        }
        let target_label = target_printer.unwrap_or_else(|| "Windows Default Printer".to_string());
        Ok(format!(
            "Dispatched {} cop{} of '{}' directly to {} (document unmodified — no token stamped).",
            copy_count,
            if copy_count == 1 { "y" } else { "ies" },
            clean_path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("file"),
            target_label
        ))
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = (copy_count, is_image, target_printer);
        Err("Direct printing requires Windows.".to_string())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectPrintResult {
    pub message: String,
    pub file_path: String,
}

#[tauri::command]
pub fn direct_print_base64(
    app: AppHandle,
    file_name: String,
    base64_data: String,
    printer_name: Option<String>,
    copies: Option<u32>,
) -> Result<DirectPrintResult, String> {
    let root = resolve_workspace_root(&app)?;
    let spool_dir = strip_extended_prefix(&root.join(SCANS_DIR_NAME).join("_print_spool"));
    fs::create_dir_all(&spool_dir).map_err(|e| format!("Failed to create spool folder: {e}"))?;
    let clean_b64 = base64_data
        .split(',')
        .next_back()
        .unwrap_or(&base64_data)
        .trim();
    let bytes = BASE64
        .decode(clean_b64)
        .map_err(|e| format!("Invalid base64 print data: {e}"))?;
    let safe_name = sanitize_windows_segment(&file_name, "print_doc.pdf", 100);
    let stamped = format!("{}_{}", Utc::now().format("%Y%m%d_%H%M%S"), safe_name);
    let dest = spool_dir.join(stamped);
    fs::write(&dest, bytes).map_err(|e| format!("Failed to stage print file: {e}"))?;
    let dest_str = dest.to_string_lossy().to_string();
    let message = direct_print_file(dest_str.clone(), printer_name, copies)?;
    Ok(DirectPrintResult {
        message,
        file_path: dest_str,
    })
}

#[derive(Debug, Deserialize)]
struct RawScannerJson {
    #[serde(rename = "Id", default)]
    id: String,
    #[serde(rename = "Name", default)]
    name: String,
    #[serde(rename = "Manufacturer", default)]
    manufacturer: String,
    #[serde(rename = "Description", default)]
    description: String,
}

#[tauri::command]
pub fn list_windows_scanners() -> Result<Vec<WindowsScannerInfo>, String> {
    let script = r#"
$list = @()
try {
  $mgr = New-Object -ComObject WIA.DeviceManager
  foreach ($info in $mgr.DeviceInfos) {
    if ($info.Type -eq 1) {
      $props = $info.Properties
      $name = ''
      $mfg = ''
      $desc = ''
      try { $name = [string]$props.Item('Name').Value } catch {}
      try { $mfg = [string]$props.Item('Manufacturer').Value } catch {}
      try { $desc = [string]$props.Item('Description').Value } catch {}
      $list += [PSCustomObject]@{
        Id = [string]$info.DeviceID
        Name = $name
        Manufacturer = $mfg
        Description = $desc
      }
    }
  }
} catch {}
$list | ConvertTo-Json -Compress -Depth 3
"#;
    let raw = run_hidden_powershell(script)?;
    let parsed: Vec<RawScannerJson> = parse_json_array_or_single(&raw);
    Ok(parsed
        .into_iter()
        .map(|s| {
            let (brand, _, _) = detect_printer_brand(&s.name, &s.manufacturer);
            WindowsScannerInfo {
                id: s.id,
                name: if s.name.is_empty() {
                    "Scanner Device".to_string()
                } else {
                    s.name
                },
                manufacturer: s.manufacturer,
                brand,
                description: s.description,
            }
        })
        .collect())
}

#[tauri::command]
pub fn trigger_wia_scan(
    app: AppHandle,
    scanner_id: Option<String>,
    dpi: Option<u32>,
    color_mode: Option<String>,
    customer_id: Option<String>,
) -> Result<ScannedFileEntry, String> {
    let root = resolve_workspace_root(&app)?;
    let scans_dir = root.join(SCANS_DIR_NAME);
    fs::create_dir_all(&scans_dir).map_err(|e| format!("Failed to create Scans folder: {e}"))?;

    let target_dpi = dpi.unwrap_or(300).clamp(75, 1200);
    let intent = match color_mode.as_deref().unwrap_or("color").to_ascii_lowercase().as_str() {
        "bw" | "blackwhite" | "text" => 4,
        "gray" | "grayscale" => 2,
        _ => 1,
    };
    let stamp = Local::now().format("%Y-%m-%d_%H-%M-%S").to_string();
    let file_name = format!("scan_{stamp}.png");
    let out_path = strip_extended_prefix(&scans_dir.join(&file_name));

    let id_match = scanner_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ps_quote)
        .unwrap_or_else(|| "''".to_string());

    let script = format!(
        r#"
$targetId = {id_match}
$outPath = {out_path}
$dpi = {target_dpi}
$intent = {intent}
$mgr = New-Object -ComObject WIA.DeviceManager
$devInfo = $null
foreach ($info in $mgr.DeviceInfos) {{
  if ($info.Type -eq 1) {{
    if ([string]::IsNullOrEmpty($targetId) -or ([string]$info.DeviceID -eq $targetId)) {{
      $devInfo = $info
      break
    }}
  }}
}}
if ($null -eq $devInfo) {{
  throw 'No compatible WIA scanner found. Ensure the printer/scanner is powered on and vendor WIA driver is installed.'
}}
$device = $devInfo.Connect()
$item = $device.Items.Item(1)
try {{ $item.Properties.Item('6146').Value = $intent }} catch {{}}
try {{ $item.Properties.Item('6147').Value = $dpi }} catch {{}}
try {{ $item.Properties.Item('6148').Value = $dpi }} catch {{}}
$img = $item.Transfer('{{B96B3CAF-0728-11D3-9D7B-0000F81EF32E}}')
$proc = New-Object -ComObject WIA.ImageProcess
$proc.Filters.Add($proc.FilterInfos.Item('Convert').FilterID)
$proc.Filters.Item(1).Properties.Item('FormatID').Value = '{{B96B3CAF-0728-11D3-9D7B-0000F81EF32E}}'
$converted = $proc.Apply($img)
if (Test-Path $outPath) {{ Remove-Item -Force $outPath }}
$converted.SaveFile($outPath)
Write-Output 'SCAN_OK'
"#,
        out_path = ps_quote(&out_path.to_string_lossy()),
    );

    run_hidden_powershell(&script)?;
    if !out_path.exists() {
        return Err("Scanner did not produce an output file.".to_string());
    }

    let bytes = fs::read(&out_path).map_err(|e| format!("Failed to read scanned file: {e}"))?;
    if let Some(cid) = customer_id.filter(|s| !s.trim().is_empty()) {
        let _ = save_customer_record_in(
            &root,
            Some(cid),
            "uploads",
            &file_name,
            &bytes,
            "image/png",
            Some("print-center".to_string()),
            Some("A4".to_string()),
            Some(format!("Direct WIA scan ({target_dpi} DPI)")),
        );
    }

    let now_local = Local::now();
    Ok(ScannedFileEntry {
        file_name,
        full_path: out_path.to_string_lossy().to_string(),
        folder_source: "Shop Scans".to_string(),
        mime_type: "image/png".to_string(),
        size_bytes: bytes.len() as u64,
        modified_at: now_local.to_rfc3339(),
        modified_epoch_ms: now_local.timestamp_millis().max(0) as u64,
    })
}

pub fn default_scan_watch_folders(shop_root: &Path) -> Vec<String> {
    let mut folders = vec![shop_root.join(SCANS_DIR_NAME).to_string_lossy().to_string()];
    if let Some(docs) = dirs::document_dir() {
        folders.push(docs.join("Scanned Documents").to_string_lossy().to_string());
    }
    if let Some(pics) = dirs::picture_dir() {
        folders.push(pics.join("ControlCenter4").to_string_lossy().to_string());
        folders.push(pics.join("Epson Scan 2").to_string_lossy().to_string());
        folders.push(pics.join("Scans").to_string_lossy().to_string());
    }
    folders.push(r"C:\Scans".to_string());
    folders
}

fn load_scan_config(root: &Path) -> ScanConfig {
    let path = root.join(SCAN_CONFIG_FILE);
    let mut cfg: ScanConfig = read_json_or_default(&path);
    if cfg.watch_folders.is_empty() {
        cfg.watch_folders = default_scan_watch_folders(root);
        cfg.updated_at = Utc::now().to_rfc3339();
    }
    cfg
}

#[tauri::command]
pub fn get_scan_watch_folders(app: AppHandle) -> Result<Vec<String>, String> {
    let root = resolve_workspace_root(&app)?;
    let scans_dir = root.join(SCANS_DIR_NAME);
    let _ = fs::create_dir_all(&scans_dir);
    Ok(load_scan_config(&root).watch_folders)
}

#[tauri::command]
pub fn set_scan_watch_folders(app: AppHandle, folders: Vec<String>) -> Result<Vec<String>, String> {
    let root = resolve_workspace_root(&app)?;
    let cleaned: Vec<String> = folders
        .into_iter()
        .map(|f| f.trim().to_string())
        .filter(|f| !f.is_empty())
        .collect();
    let final_folders = if cleaned.is_empty() {
        default_scan_watch_folders(&root)
    } else {
        cleaned
    };
    let cfg = ScanConfig {
        watch_folders: final_folders.clone(),
        updated_at: Utc::now().to_rfc3339(),
    };
    write_json_atomic(&root.join(SCAN_CONFIG_FILE), &cfg)?;
    Ok(final_folders)
}

fn is_supported_scan_ext(path: &Path) -> bool {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    matches!(ext.as_str(), "png" | "jpg" | "jpeg" | "pdf" | "tif" | "tiff" | "bmp")
}

#[tauri::command]
pub fn list_scanned_files(app: AppHandle, limit: Option<usize>) -> Result<Vec<ScannedFileEntry>, String> {
    let root = resolve_workspace_root(&app)?;
    let scans_dir = root.join(SCANS_DIR_NAME);
    let _ = fs::create_dir_all(&scans_dir);
    let cfg = load_scan_config(&root);
    let max_items = limit.unwrap_or(40).clamp(1, 200);

    let mut items: Vec<ScannedFileEntry> = Vec::new();
    for folder_str in &cfg.watch_folders {
        let dir = PathBuf::from(folder_str);
        if !dir.exists() || !dir.is_dir() {
            continue;
        }
        let source_label = dir
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or(folder_str)
            .to_string();

        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let p = entry.path();
            if !p.is_file() || !is_supported_scan_ext(&p) {
                continue;
            }
            let Ok(meta) = entry.metadata() else {
                continue;
            };
            let modified_sys = meta.modified().unwrap_or(std::time::SystemTime::UNIX_EPOCH);
            let dt: DateTime<Local> = DateTime::from(modified_sys);
            let file_name = entry.file_name().to_string_lossy().to_string();
            items.push(ScannedFileEntry {
                mime_type: guess_mime(&file_name),
                file_name,
                full_path: strip_extended_prefix(&p).to_string_lossy().to_string(),
                folder_source: source_label.clone(),
                size_bytes: meta.len(),
                modified_at: dt.to_rfc3339(),
                modified_epoch_ms: dt.timestamp_millis().max(0) as u64,
            });
        }
    }

    items.sort_by_key(|a| std::cmp::Reverse(a.modified_epoch_ms));
    items.truncate(max_items);
    Ok(items)
}

pub(crate) fn verify_scan_watch_path(root: &Path, candidate: &Path) -> Result<PathBuf, String> {
    let cfg = load_scan_config(root);
    for folder in &cfg.watch_folders {
        let base = PathBuf::from(folder);
        if base.exists() {
            if let Ok(resolved) = ensure_safe_child_path(&base, candidate) {
                return Ok(resolved);
            }
        }
    }
    Err("Requested file is outside configured scan folders.".to_string())
}

#[tauri::command]
pub fn read_scan_file_base64(app: AppHandle, scan_path: String) -> Result<String, String> {
    let root = resolve_workspace_root(&app)?;
    let safe_path = verify_scan_watch_path(&root, Path::new(&scan_path))?;
    let bytes = fs::read(&safe_path).map_err(|e| format!("Failed to read scan file: {e}"))?;
    Ok(BASE64.encode(bytes))
}

#[tauri::command]
pub fn assign_scan_to_customer(
    app: AppHandle,
    scan_path: String,
    customer_id: String,
) -> Result<CustomerRecord, String> {
    let root = resolve_workspace_root(&app)?;
    let verified = verify_scan_watch_path(&root, Path::new(&scan_path))?;
    let bytes = fs::read(&verified).map_err(|e| format!("Failed to read scan file: {e}"))?;
    let file_name = verified
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("scan.png")
        .to_string();
    let mime = guess_mime(&file_name);
    save_customer_record_in(
        &root,
        Some(customer_id),
        "uploads",
        &file_name,
        &bytes,
        &mime,
        Some("print-center".to_string()),
        None,
        Some("Assigned from Live Scanner Feed".to_string()),
    )
}

// --- Daily Print Token Queue (Token NEVER printed on customer documents) ---

pub fn format_token(seq: u32) -> String {
    format!("T-{seq:03}")
}

fn load_token_store_for_date(root: &Path, today: &str) -> PrintTokenStore {
    let path = root.join(PRINT_TOKENS_FILE);
    let mut store: PrintTokenStore = read_json_or_default(&path);
    if store.current_date != today {
        store.current_date = today.to_string();
        store.last_seq = 0;
        store.tokens.retain(|t| t.token_date == today);
    }
    store
}

#[allow(clippy::too_many_arguments)]
pub fn create_print_token_in(
    root: &Path,
    today: &str,
    customer_id: String,
    customer_name: String,
    customer_phone: String,
    file_name: String,
    file_path: String,
    printer_name: String,
    copies: u32,
    summary: String,
    source: String,
    status: String,
    whatsapp_job_id: Option<String>,
) -> Result<PrintTokenEntry, String> {
    init_workspace_dirs(root)?;
    let mut store = load_token_store_for_date(root, today);

    // Avoid duplicating a token for the same WhatsApp job ID
    if let Some(ref wa_id) = whatsapp_job_id {
        if let Some(existing) = store
            .tokens
            .iter()
            .find(|t| t.whatsapp_job_id.as_deref() == Some(wa_id.as_str()))
        {
            return Ok(existing.clone());
        }
    }

    store.last_seq += 1;
    let seq = store.last_seq;
    let token_number = format_token(seq);
    let now = Utc::now().to_rfc3339();
    let entry = PrintTokenEntry {
        id: format!("tok_{}_{}", today.replace('-', ""), seq),
        token_number,
        token_seq: seq,
        token_date: today.to_string(),
        status,
        customer_id,
        customer_name,
        customer_phone,
        file_name,
        file_path,
        printer_name,
        copies: copies.max(1),
        summary,
        source,
        whatsapp_job_id,
        created_at: now.clone(),
        updated_at: now,
    };
    store.tokens.insert(0, entry.clone());
    store.tokens.truncate(300);
    write_json_atomic(&root.join(PRINT_TOKENS_FILE), &store)?;
    Ok(entry)
}

pub fn lookup_print_token_in(root: &Path, today: &str, query: &str) -> Result<Option<PrintTokenEntry>, String> {
    let store = load_token_store_for_date(root, today);
    let q = query.trim().to_ascii_uppercase();
    if q.is_empty() {
        return Ok(None);
    }
    let normalized = if let Ok(num) = q.trim_start_matches("T-").trim_start_matches('T').parse::<u32>() {
        format_token(num)
    } else {
        q.clone()
    };
    Ok(store
        .tokens
        .into_iter()
        .find(|t| t.token_number.eq_ignore_ascii_case(&normalized) || t.customer_phone.contains(&q)))
}

#[tauri::command]
pub fn list_print_tokens(app: AppHandle) -> Result<Vec<PrintTokenEntry>, String> {
    let root = resolve_workspace_root(&app)?;
    let today = Local::now().format("%Y-%m-%d").to_string();
    Ok(load_token_store_for_date(&root, &today).tokens)
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub fn create_print_token(
    app: AppHandle,
    customer_id: String,
    customer_name: String,
    customer_phone: String,
    file_name: String,
    file_path: String,
    printer_name: Option<String>,
    copies: Option<u32>,
    summary: Option<String>,
    source: Option<String>,
    status: Option<String>,
    whatsapp_job_id: Option<String>,
) -> Result<PrintTokenEntry, String> {
    let root = resolve_workspace_root(&app)?;
    let today = Local::now().format("%Y-%m-%d").to_string();
    create_print_token_in(
        &root,
        &today,
        customer_id,
        customer_name,
        customer_phone,
        file_name,
        file_path,
        printer_name.unwrap_or_default(),
        copies.unwrap_or(1),
        summary.unwrap_or_else(|| "Direct Print".to_string()),
        source.unwrap_or_else(|| "direct".to_string()),
        status.unwrap_or_else(|| "awaiting_shopkeeper".to_string()),
        whatsapp_job_id,
    )
}

#[tauri::command]
pub fn update_print_token_status(
    app: AppHandle,
    token_id: String,
    status: String,
    printer_name: Option<String>,
) -> Result<PrintTokenEntry, String> {
    let root = resolve_workspace_root(&app)?;
    let today = Local::now().format("%Y-%m-%d").to_string();
    let mut store = load_token_store_for_date(&root, &today);
    let pos = store
        .tokens
        .iter()
        .position(|t| t.id == token_id || t.token_number.eq_ignore_ascii_case(&token_id))
        .ok_or_else(|| "Print token not found for today.".to_string())?;
    store.tokens[pos].status = status;
    if let Some(p) = printer_name {
        if !p.trim().is_empty() {
            store.tokens[pos].printer_name = p;
        }
    }
    store.tokens[pos].updated_at = Utc::now().to_rfc3339();
    let updated = store.tokens[pos].clone();
    write_json_atomic(&root.join(PRINT_TOKENS_FILE), &store)?;
    Ok(updated)
}

#[tauri::command]
pub fn lookup_print_token(app: AppHandle, query: String) -> Result<Option<PrintTokenEntry>, String> {
    let root = resolve_workspace_root(&app)?;
    let today = Local::now().format("%Y-%m-%d").to_string();
    lookup_print_token_in(&root, &today, &query)
}

// --- Customer Portal Staging Pack ---

#[allow(clippy::too_many_arguments)]
pub fn prepare_portal_staging_pack_in(
    root: &Path,
    customer_id: Option<String>,
    portal_slug: &str,
    portal_name: &str,
    summary_text: &str,
    existing_file_paths: Vec<String>,
    uploaded_files: Vec<PortalUploadFileInput>,
) -> Result<PortalStagingPackResult, String> {
    init_workspace_dirs(root)?;
    let target_entry = match customer_id {
        Some(id) if !id.trim().is_empty() => {
            let index: Vec<CustomerIndexEntry> =
                read_json_or_default(&root.join(CUSTOMERS_INDEX_FILE));
            match index.into_iter().find(|c| c.id == id) {
                Some(e) => e,
                None => get_or_create_walk_in(root)?,
            }
        }
        _ => get_or_create_walk_in(root)?,
    };

    let safe_slug = sanitize_windows_segment(portal_slug, "portal", 48);
    let customer_dir = root.join(CUSTOMERS_DIR_NAME).join(&target_entry.folder_name);
    let pack_dir = strip_extended_prefix(&customer_dir.join("PortalPacks").join(&safe_slug));
    fs::create_dir_all(&pack_dir)
        .map_err(|e| format!("Failed to create portal pack folder: {e}"))?;

    let mut saved_files: Vec<String> = Vec::new();

    let summary_name = format!("{safe_slug}_application_data.txt");
    let summary_path = pack_dir.join(&summary_name);
    let summary_content = format!(
        "Portal: {portal_name}\nCustomer: {} ({})\nPrepared: {}\n\n{}",
        target_entry.name,
        target_entry.phone,
        Local::now().format("%Y-%m-%d %H:%M:%S"),
        summary_text
    );
    fs::write(&summary_path, summary_content.as_bytes())
        .map_err(|e| format!("Failed to write portal data summary: {e}"))?;
    saved_files.push(summary_path.to_string_lossy().to_string());

    for src_str in existing_file_paths {
        let src_path = PathBuf::from(src_str.trim());
        let Ok(verified_src) = ensure_safe_child_path(root, &src_path) else {
            continue;
        };
        if !verified_src.is_file() {
            continue;
        }
        let orig_name = verified_src
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("document.bin");
        let dest_path = pack_dir.join(sanitize_windows_segment(orig_name, "document.bin", 120));
        if fs::copy(&verified_src, &dest_path).is_ok() {
            saved_files.push(dest_path.to_string_lossy().to_string());
        }
    }

    for up in uploaded_files {
        let clean_b64 = up
            .base64_data
            .split(',')
            .next_back()
            .unwrap_or(&up.base64_data)
            .trim();
        let Ok(bytes) = BASE64.decode(clean_b64) else {
            continue;
        };
        let safe_name = sanitize_windows_segment(&up.file_name, "upload.bin", 120);
        let dest_path = pack_dir.join(&safe_name);
        if fs::write(&dest_path, &bytes).is_ok() {
            saved_files.push(dest_path.to_string_lossy().to_string());
        }
    }

    // Register portal summary inside customer's profile.json under "exports"
    let profile_path = customer_dir.join("profile.json");
    let mut profile: CustomerProfile = read_json_or_default(&profile_path);
    let summary_bytes = fs::read(&summary_path).unwrap_or_default();
    let digest = sha256_hex(&summary_bytes);
    let now = Utc::now().to_rfc3339();
    let rel_path = format!(r"PortalPacks\{safe_slug}\{summary_name}");
    if !profile.records.iter().any(|r| r.relative_path == rel_path) {
        profile.records.insert(
            0,
            CustomerRecord {
                id: format!("pack_{}", Utc::now().timestamp_nanos_opt().unwrap_or(0)),
                category: "exports".to_string(),
                file_name: summary_name.clone(),
                relative_path: rel_path,
                full_path: summary_path.to_string_lossy().to_string(),
                mime_type: "text/plain".to_string(),
                size_bytes: summary_bytes.len(),
                sha256: digest,
                tags: vec!["PortalPack".to_string(), safe_slug.clone()],
                pinned: false,
                notes: format!("{portal_name} staging pack ({} files)", saved_files.len()),
                tool_slug: Some("bd-portal".to_string()),
                paper_size: None,
                summary: Some(format!("{portal_name} application pack")),
                created_at: now.clone(),
            },
        );
        sort_records(&mut profile.records);
        profile.updated_at = now.clone();
        write_json_atomic(&profile_path, &profile)?;

        let index_path = root.join(CUSTOMERS_INDEX_FILE);
        let mut index: Vec<CustomerIndexEntry> = read_json_or_default(&index_path);
        if let Some(entry) = index.iter_mut().find(|c| c.id == target_entry.id) {
            recalc_entry_stats(entry, &profile.records);
            entry.updated_at = now;
            write_json_atomic(&index_path, &index)?;
        }
    }

    Ok(PortalStagingPackResult {
        pack_folder_path: pack_dir.to_string_lossy().to_string(),
        summary_path: summary_path.to_string_lossy().to_string(),
        saved_files,
    })
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub fn prepare_portal_staging_pack(
    app: AppHandle,
    customer_id: Option<String>,
    portal_slug: String,
    portal_name: String,
    summary_text: String,
    existing_file_paths: Vec<String>,
    uploaded_files: Vec<PortalUploadFileInput>,
) -> Result<PortalStagingPackResult, String> {
    let root = resolve_workspace_root(&app)?;
    prepare_portal_staging_pack_in(
        &root,
        customer_id,
        &portal_slug,
        &portal_name,
        &summary_text,
        existing_file_paths,
        uploaded_files,
    )
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeWordPdfResult {
    pub engine: String,
    pub pdf_base64: String,
    pub file_name: String,
}

/// Converts a .doc or .docx file to PDF natively on Windows using Microsoft Word COM
/// (preserving 100% original Bijoy SutonnyMJ fonts, tables, headers, footers & images),
/// with automatic fallback to LibreOffice headless if installed.
#[tauri::command]
pub fn convert_word_to_pdf_native(
    app: AppHandle,
    file_name: String,
    base64_data: String,
) -> Result<NativeWordPdfResult, String> {
    let root = resolve_workspace_root(&app)?;
    let stage_dir = strip_extended_prefix(&root.join(SCANS_DIR_NAME).join("_doc_convert"));
    fs::create_dir_all(&stage_dir)
        .map_err(|e| format!("Failed to create document conversion folder: {e}"))?;

    let clean_b64 = base64_data
        .split(',')
        .next_back()
        .unwrap_or(&base64_data)
        .trim();
    let bytes = BASE64
        .decode(clean_b64)
        .map_err(|e| format!("Invalid base64 Word document data: {e}"))?;

    let safe_name = sanitize_windows_segment(&file_name, "document.docx", 100);
    let stamp = Utc::now().format("%Y%m%d_%H%M%S_%3f").to_string();
    let input_path = stage_dir.join(format!("{stamp}_{safe_name}"));
    let output_pdf_name = Path::new(&safe_name)
        .file_stem()
        .and_then(|s| s.to_str())
        .map(|s| format!("{s}.pdf"))
        .unwrap_or_else(|| "document.pdf".to_string());
    let output_pdf_path = stage_dir.join(format!("{stamp}_{output_pdf_name}"));

    fs::write(&input_path, bytes)
        .map_err(|e| format!("Failed to stage Word document: {e}"))?;

    #[cfg(target_os = "windows")]
    {
        // 1. Try Microsoft Word COM automation first (preserves exact Bijoy SutonnyMJ glyphs)
        let word_script = format!(
            r#"
$inPath = {in_path}
$outPath = {out_path}
$word = $null
$doc = $null
try {{
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0
  $doc = $word.Documents.Open($inPath, $false, $true)
  # 17 = wdExportFormatPDF
  $doc.ExportAsFixedFormat($outPath, 17, $false, 0, 0, 1, 1, 0, $true, $true, 0, $true, $true, $false)
  if (Test-Path $outPath) {{ Write-Output 'MS_WORD_OK' }}
}} catch {{
  Write-Error $_.Exception.Message
}} finally {{
  if ($null -ne $doc) {{ try {{ $doc.Close($false) | Out-Null }} catch {{}} }}
  if ($null -ne $word) {{ try {{ $word.Quit() | Out-Null }} catch {{}} }}
}}
"#,
            in_path = ps_quote(&input_path.to_string_lossy()),
            out_path = ps_quote(&output_pdf_path.to_string_lossy()),
        );

        let mut engine_used: Option<&str> = None;
        if let Ok(out) = run_hidden_powershell(&word_script) {
            if out.contains("MS_WORD_OK") && output_pdf_path.exists() {
                engine_used = Some("ms-word");
            }
        }

        // 2. Fallback to LibreOffice headless if MS Word is unavailable
        if engine_used.is_none() {
            let lo_candidates = [
                PathBuf::from(r"C:\Program Files\LibreOffice\program\soffice.exe"),
                PathBuf::from(r"C:\Program Files (x86)\LibreOffice\program\soffice.exe"),
            ];
            let soffice = lo_candidates.into_iter().find(|p| p.exists());
            if let Some(bin) = soffice {
                let mut cmd = Command::new(bin);
                cmd.args([
                    "--headless",
                    "--convert-to",
                    "pdf",
                    "--outdir",
                    &stage_dir.to_string_lossy(),
                    &input_path.to_string_lossy(),
                ])
                .creation_flags(CREATE_NO_WINDOW);
                let _ = cmd.output();

                let lo_out = input_path.with_extension("pdf");
                if lo_out.exists() {
                    let _ = fs::rename(&lo_out, &output_pdf_path);
                }
                if output_pdf_path.exists() {
                    engine_used = Some("libreoffice");
                }
            }
        }

        let _ = fs::remove_file(&input_path);

        if let Some(engine) = engine_used {
            let pdf_bytes = fs::read(&output_pdf_path)
                .map_err(|e| format!("Failed to read exported PDF: {e}"))?;
            let _ = fs::remove_file(&output_pdf_path);
            return Ok(NativeWordPdfResult {
                engine: engine.to_string(),
                pdf_base64: BASE64.encode(pdf_bytes),
                file_name: output_pdf_name,
            });
        }

        let _ = fs::remove_file(&output_pdf_path);
        Err("NATIVE_OFFICE_UNAVAILABLE: Neither Microsoft Word nor LibreOffice was found on this PC. Use the built-in Smart Bangla + English PDF mode instead.".to_string())
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = fs::remove_file(&input_path);
        Err("NATIVE_OFFICE_UNAVAILABLE: Native Word COM conversion requires Windows.".to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::shop_fs::upsert_customer_in;
    use tempfile::tempdir;

    #[test]
    fn test_detect_printer_brand() {
        let (brand, generic, url) = detect_printer_brand("TOSHIBA e-STUDIO2523A", "TOSHIBA e-STUDIO Universal");
        assert_eq!(brand, "Toshiba");
        assert!(!generic);
        assert!(url.contains("toshiba"));

        let (brand_e, generic_e, _) = detect_printer_brand("EPSON L3250 Series", "Microsoft IPP Class Driver");
        assert_eq!(brand_e, "Epson");
        assert!(generic_e);

        let (brand_c, _, _) = detect_printer_brand("Canon G2010", "Canon G2010 series");
        assert_eq!(brand_c, "Canon");
    }

    #[test]
    fn test_daily_token_sequence_and_lookup() {
        let dir = tempdir().unwrap();
        let root = dir.path().join("Shop");
        init_workspace_dirs(&root).unwrap();

        let t1 = create_print_token_in(
            &root,
            "2026-12-26",
            "c1".to_string(),
            "Rahim".to_string(),
            "01711000001".to_string(),
            "cv.pdf".to_string(),
            "C:\\cv.pdf".to_string(),
            "EPSON L3250".to_string(),
            1,
            "1 copy BW".to_string(),
            "whatsapp".to_string(),
            "awaiting_shopkeeper".to_string(),
            Some("wa_job_1".to_string()),
        )
        .unwrap();
        assert_eq!(t1.token_number, "T-001");

        // Duplicate job ID returns same token
        let t1_dup = create_print_token_in(
            &root,
            "2026-12-26",
            "c1".to_string(),
            "Rahim".to_string(),
            "01711000001".to_string(),
            "cv.pdf".to_string(),
            "C:\\cv.pdf".to_string(),
            "EPSON L3250".to_string(),
            1,
            "1 copy BW".to_string(),
            "whatsapp".to_string(),
            "awaiting_shopkeeper".to_string(),
            Some("wa_job_1".to_string()),
        )
        .unwrap();
        assert_eq!(t1_dup.token_number, "T-001");

        let t2 = create_print_token_in(
            &root,
            "2026-12-26",
            "c2".to_string(),
            "Karim".to_string(),
            "01711000002".to_string(),
            "nid.pdf".to_string(),
            "C:\\nid.pdf".to_string(),
            "".to_string(),
            2,
            "2 copies".to_string(),
            "direct".to_string(),
            "printed".to_string(),
            None,
        )
        .unwrap();
        assert_eq!(t2.token_number, "T-002");

        let found = lookup_print_token_in(&root, "2026-12-26", "2").unwrap().unwrap();
        assert_eq!(found.customer_name, "Karim");

        // Next day resets cleanly back to T-001
        let t_next = create_print_token_in(
            &root,
            "2026-12-27",
            "c3".to_string(),
            "Nusrat".to_string(),
            "01711000003".to_string(),
            "form.pdf".to_string(),
            "C:\\form.pdf".to_string(),
            "".to_string(),
            1,
            "1 copy".to_string(),
            "direct".to_string(),
            "printed".to_string(),
            None,
        )
        .unwrap();
        assert_eq!(t_next.token_number, "T-001");
    }

    #[test]
    fn test_portal_staging_pack_saves_under_customer() {
        let dir = tempdir().unwrap();
        let root = dir.path().join("Shop");
        init_workspace_dirs(&root).unwrap();

        let cust = upsert_customer_in(
            &root,
            None,
            "Sadia Islam".to_string(),
            "01822334455".to_string(),
            "".to_string(),
        )
        .unwrap();
        let existing_file = save_customer_record_in(
            &root,
            Some(cust.id.clone()),
            "uploads",
            "photo.jpg",
            b"fakejpegdata",
            "image/jpeg",
            None,
            None,
            None,
        )
        .unwrap();

        let result = prepare_portal_staging_pack_in(
            &root,
            Some(cust.id.clone()),
            "teletalk-alljobs",
            "Teletalk AllJobs Govt Portal",
            "Applicant: Sadia Islam\nMobile: 01822334455",
            vec![existing_file.full_path],
            vec![PortalUploadFileInput {
                file_name: "signature.jpg".to_string(),
                base64_data: BASE64.encode(b"sigbytes"),
            }],
        )
        .unwrap();

        assert!(Path::new(&result.pack_folder_path).exists());
        assert!(Path::new(&result.summary_path).exists());
        assert_eq!(result.saved_files.len(), 3);
        let summary = fs::read_to_string(&result.summary_path).unwrap();
        assert!(summary.contains("Teletalk AllJobs Govt Portal"));
        assert!(summary.contains("Sadia Islam"));
    }

    #[test]
    fn test_verify_scan_watch_path_allows_watched_and_blocks_outside() {
        let dir = tempdir().unwrap();
        let root = dir.path().join("Shop");
        init_workspace_dirs(&root).unwrap();
        let custom_scan_dir = dir.path().join("ExternalScans");
        fs::create_dir_all(&custom_scan_dir).unwrap();
        let scan_file = custom_scan_dir.join("nid_scan.png");
        fs::write(&scan_file, b"png").unwrap();

        let outside_file = dir.path().join("secret.png");
        fs::write(&outside_file, b"nope").unwrap();

        let cfg = ScanConfig {
            watch_folders: vec![custom_scan_dir.to_string_lossy().to_string()],
            updated_at: Utc::now().to_rfc3339(),
        };
        write_json_atomic(&root.join(SCAN_CONFIG_FILE), &cfg).unwrap();

        assert!(verify_scan_watch_path(&root, &scan_file).is_ok());
        assert!(verify_scan_watch_path(&root, &outside_file).is_err());
    }
}
