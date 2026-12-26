use crate::shop_fs::{sanitize_windows_segment, strip_extended_prefix};
use serde::Serialize;
use serde_json::Value;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");
const REPO_API_LATEST: &str =
    "https://api.github.com/repos/itnafi1000-del/tech-with-ibrahim-tools/releases/latest";
const ALLOWED_RELEASE_PREFIX: &str =
    "https://github.com/itnafi1000-del/tech-with-ibrahim-tools/releases/download/";
const PORTABLE_NODE_URL: &str = "https://nodejs.org/dist/v22.14.0/win-x64/node.exe";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppUpdateInfo {
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
    pub release_notes: String,
    pub asset_name: Option<String>,
    pub download_url: Option<String>,
    pub size_bytes: Option<u64>,
    pub release_page_url: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NodeRuntimeStatus {
    pub available: bool,
    pub path: Option<String>,
    pub is_portable: bool,
    pub version: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgressPayload {
    pub task_id: String,
    pub label: String,
    pub downloaded_bytes: u64,
    pub total_bytes: u64,
    pub percent: u8,
    pub status: String,
}

pub fn parse_semver(raw: &str) -> Option<(u64, u64, u64)> {
    let clean = raw.trim().trim_start_matches(['v', 'V']);
    let core = clean.split('-').next().unwrap_or(clean);
    let mut parts = core.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    let patch = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    Some((major, minor, patch))
}

pub fn is_newer_version(current: &str, latest: &str) -> bool {
    match (parse_semver(current), parse_semver(latest)) {
        (Some(c), Some(l)) => l > c,
        _ => false,
    }
}

pub fn is_allowed_update_url(url: &str) -> bool {
    let trimmed = url.trim();
    trimmed.starts_with(ALLOWED_RELEASE_PREFIX)
        && !trimmed.contains("..")
        && !trimmed.chars().any(|c| c.is_whitespace() || c.is_control())
}

fn stream_download_with_progress(
    app: &AppHandle,
    task_id: &str,
    label: &str,
    url: &str,
    dest_part: &Path,
) -> Result<u64, String> {
    if let Some(parent) = dest_part.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create download folder: {e}"))?;
    }

    let resp = ureq::get(url)
        .set("User-Agent", &format!("TechWithIbrahimTools/{CURRENT_VERSION}"))
        .timeout(Duration::from_secs(300))
        .call()
        .map_err(|e| format!("Download connection failed: {e}"))?;

    let total_bytes = resp
        .header("Content-Length")
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(0);

    let mut reader = resp.into_reader();
    let mut file = File::create(dest_part).map_err(|e| format!("Failed to create file: {e}"))?;
    let mut buf = vec![0u8; 64 * 1024];
    let mut downloaded: u64 = 0;
    let mut last_percent: u8 = 255;

    let _ = app.emit(
        "download-progress",
        DownloadProgressPayload {
            task_id: task_id.to_string(),
            label: label.to_string(),
            downloaded_bytes: 0,
            total_bytes,
            percent: 0,
            status: "downloading".to_string(),
        },
    );

    loop {
        let n = reader
            .read(&mut buf)
            .map_err(|e| format!("Download stream interrupted: {e}"))?;
        if n == 0 {
            break;
        }
        file.write_all(&buf[..n])
            .map_err(|e| format!("Failed to write download data: {e}"))?;
        downloaded += n as u64;

        let percent = downloaded
            .saturating_mul(100)
            .checked_div(total_bytes)
            .map(|p| p.min(100) as u8)
            .unwrap_or(0);
        if percent != last_percent || downloaded == total_bytes {
            last_percent = percent;
            let _ = app.emit(
                "download-progress",
                DownloadProgressPayload {
                    task_id: task_id.to_string(),
                    label: label.to_string(),
                    downloaded_bytes: downloaded,
                    total_bytes,
                    percent,
                    status: "downloading".to_string(),
                },
            );
        }
    }

    file.flush()
        .map_err(|e| format!("Failed to flush downloaded file: {e}"))?;
    Ok(downloaded)
}

pub fn portable_node_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = strip_extended_prefix(
        &app.path()
            .app_local_data_dir()
            .map_err(|e| format!("Failed to locate local data directory: {e}"))?,
    );
    let bin = if cfg!(target_os = "windows") {
        "node.exe"
    } else {
        "node"
    };
    Ok(dir.join("runtime").join(bin))
}

fn query_node_version(path: &Path) -> Option<String> {
    let mut cmd = Command::new(path);
    cmd.arg("--version");
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let out = cmd.output().ok()?;
    if !out.status.success() {
        return None;
    }
    Some(String::from_utf8_lossy(&out.stdout).trim().to_string())
}

#[tauri::command]
pub fn check_app_update() -> Result<AppUpdateInfo, String> {
    let resp = ureq::get(REPO_API_LATEST)
        .set("User-Agent", &format!("TechWithIbrahimTools/{CURRENT_VERSION}"))
        .set("Accept", "application/vnd.github+json")
        .timeout(Duration::from_secs(12))
        .call()
        .map_err(|e| format!("Could not reach GitHub Releases: {e}"))?;

    let data: Value = resp
        .into_json()
        .map_err(|e| format!("Invalid GitHub Releases JSON: {e}"))?;

    let latest_tag = data["tag_name"]
        .as_str()
        .unwrap_or(CURRENT_VERSION)
        .trim()
        .to_string();
    let release_notes = data["body"]
        .as_str()
        .unwrap_or("")
        .chars()
        .take(1600)
        .collect::<String>();
    let release_page_url = data["html_url"]
        .as_str()
        .unwrap_or("https://github.com/itnafi1000-del/tech-with-ibrahim-tools/releases/latest")
        .to_string();

    let mut asset_name = None;
    let mut download_url = None;
    let mut size_bytes = None;

    if let Some(assets) = data["assets"].as_array() {
        for asset in assets {
            let name = asset["name"].as_str().unwrap_or("");
            if name.to_ascii_lowercase().ends_with(".exe") {
                asset_name = Some(name.to_string());
                download_url = asset["browser_download_url"].as_str().map(String::from);
                size_bytes = asset["size"].as_u64();
                break;
            }
        }
    }

    Ok(AppUpdateInfo {
        current_version: CURRENT_VERSION.to_string(),
        update_available: is_newer_version(CURRENT_VERSION, &latest_tag),
        latest_version: latest_tag.trim_start_matches(['v', 'V']).to_string(),
        release_notes,
        asset_name,
        download_url,
        size_bytes,
        release_page_url,
    })
}

#[tauri::command]
pub fn download_and_install_update(
    app: AppHandle,
    download_url: String,
    file_name: String,
) -> Result<Value, String> {
    if !is_allowed_update_url(&download_url) {
        return Err("Blocked untrusted download URL. Only official GitHub releases are allowed.".to_string());
    }
    if !file_name.to_ascii_lowercase().ends_with(".exe") {
        return Err("Installer file must be a .exe executable.".to_string());
    }

    let safe_base = sanitize_windows_segment(
        file_name.trim_end_matches(".exe").trim_end_matches(".EXE"),
        "TechWithIbrahimTools-Setup",
        90,
    );
    let final_name = format!("{safe_base}.exe");
    let update_dir = std::env::temp_dir().join("twi-updates");
    let part_path = update_dir.join(format!("{final_name}.part"));
    let final_path = update_dir.join(&final_name);

    let size = stream_download_with_progress(
        &app,
        "app-update",
        &final_name,
        &download_url,
        &part_path,
    )?;

    if final_path.exists() {
        let _ = fs::remove_file(&final_path);
    }
    fs::rename(&part_path, &final_path)
        .map_err(|e| format!("Failed to finalize installer file: {e}"))?;

    let _ = app.emit(
        "download-progress",
        DownloadProgressPayload {
            task_id: "app-update".to_string(),
            label: final_name.clone(),
            downloaded_bytes: size,
            total_bytes: size,
            percent: 100,
            status: "complete".to_string(),
        },
    );

    #[cfg(target_os = "windows")]
    {
        Command::new(&final_path)
            .spawn()
            .map_err(|e| format!("Downloaded installer, but failed to launch it: {e}"))?;
    }

    Ok(serde_json::json!({
        "ok": true,
        "path": strip_extended_prefix(&final_path).to_string_lossy().to_string(),
        "sizeBytes": size
    }))
}

#[tauri::command]
pub fn check_node_runtime(app: AppHandle) -> Result<NodeRuntimeStatus, String> {
    if let Ok(portable) = portable_node_path(&app) {
        if portable.exists() {
            let ver = query_node_version(&portable);
            return Ok(NodeRuntimeStatus {
                available: ver.is_some(),
                path: Some(portable.to_string_lossy().to_string()),
                is_portable: true,
                version: ver,
            });
        }
    }

    #[cfg(target_os = "windows")]
    {
        let mut candidates: Vec<PathBuf> = vec![
            PathBuf::from(r"C:\Program Files\nodejs\node.exe"),
            PathBuf::from(r"C:\Program Files (x86)\nodejs\node.exe"),
        ];
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            candidates.push(PathBuf::from(local).join("Programs").join("nodejs").join("node.exe"));
        }
        if let Ok(path_env) = std::env::var("PATH") {
            for entry in std::env::split_paths(&path_env) {
                candidates.push(entry.join("node.exe"));
            }
        }
        for c in candidates {
            let clean = strip_extended_prefix(&c);
            if clean.exists() {
                if let Some(ver) = query_node_version(&clean) {
                    return Ok(NodeRuntimeStatus {
                        available: true,
                        path: Some(clean.to_string_lossy().to_string()),
                        is_portable: false,
                        version: Some(ver),
                    });
                }
            }
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        let p = PathBuf::from("node");
        if let Some(ver) = query_node_version(&p) {
            return Ok(NodeRuntimeStatus {
                available: true,
                path: Some("node".to_string()),
                is_portable: false,
                version: Some(ver),
            });
        }
    }

    Ok(NodeRuntimeStatus {
        available: false,
        path: None,
        is_portable: false,
        version: None,
    })
}

#[tauri::command]
pub fn download_portable_node_runtime(app: AppHandle) -> Result<Value, String> {
    let dest = portable_node_path(&app)?;
    let part = dest.with_extension("exe.part");

    let size = stream_download_with_progress(
        &app,
        "node-runtime",
        "Portable Node.js Runtime (v22.14.0)",
        PORTABLE_NODE_URL,
        &part,
    )?;

    if dest.exists() {
        let _ = fs::remove_file(&dest);
    }
    fs::rename(&part, &dest).map_err(|e| format!("Failed to place Node.js runtime: {e}"))?;

    let ver = query_node_version(&dest).ok_or_else(|| {
        "Downloaded Node.js runtime failed verification check.".to_string()
    })?;

    let _ = app.emit(
        "download-progress",
        DownloadProgressPayload {
            task_id: "node-runtime".to_string(),
            label: "Portable Node.js Runtime (v22.14.0)".to_string(),
            downloaded_bytes: size,
            total_bytes: size,
            percent: 100,
            status: "complete".to_string(),
        },
    );

    Ok(serde_json::json!({
        "ok": true,
        "path": strip_extended_prefix(&dest).to_string_lossy().to_string(),
        "version": ver,
        "sizeBytes": size
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_semver_comparison() {
        assert!(is_newer_version("1.2.0", "1.2.1"));
        assert!(is_newer_version("1.2.0", "v1.10.0"));
        assert!(is_newer_version("1.2.0", "2.0.0"));
        assert!(!is_newer_version("1.2.0", "1.2.0"));
        assert!(!is_newer_version("1.2.0", "1.1.9"));
    }

    #[test]
    fn test_update_url_allowlist() {
        assert!(is_allowed_update_url(
            "https://github.com/itnafi1000-del/tech-with-ibrahim-tools/releases/download/v1.2.0/Tech.With.Ibrahim.Tools_1.2.0_x64-setup.exe"
        ));
        assert!(!is_allowed_update_url("https://evil.example.com/setup.exe"));
        assert!(!is_allowed_update_url(
            "https://github.com/itnafi1000-del/tech-with-ibrahim-tools/releases/download/../evil.exe"
        ));
    }
}
