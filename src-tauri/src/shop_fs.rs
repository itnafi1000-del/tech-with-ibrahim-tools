use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Component, Path, PathBuf};
use tauri::{AppHandle, Manager};

const DEFAULT_SHOP_FOLDER_NAME: &str = "Tech With Ibrahim Shop";
const CONFIG_FILE_NAME: &str = "shop-config.json";
const CONTEXT_FILE_NAME: &str = "shop-context.json";
const CUSTOMERS_INDEX_FILE: &str = "customers-index.json";
const CUSTOMERS_DIR_NAME: &str = "Customers";
const WALK_IN_ID: &str = "walk_in_general";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShopConfig {
    pub workspace_path: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShopServiceItem {
    pub id: String,
    pub name: String,
    pub price: String,
    pub enabled: bool,
    pub keywords: Vec<String>,
    #[serde(default)]
    pub notes: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PaymentNumbers {
    #[serde(default)]
    pub bkash: String,
    #[serde(default)]
    pub nagad: String,
    #[serde(default)]
    pub rocket: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShopContext {
    pub shop_name: String,
    pub owner_name: String,
    pub address: String,
    pub phone: String,
    pub payment_numbers: PaymentNumbers,
    pub opening_hours: String,
    pub weekly_off_day: String,
    pub services: Vec<ShopServiceItem>,
    pub custom_rules: String,
    pub reply_mode: String,
    pub ai_provider: String,
    #[serde(default)]
    pub api_key: String,
    #[serde(default)]
    pub model: String,
    #[serde(default)]
    pub ollama_url: String,
    #[serde(default = "default_true")]
    pub auto_reply_on_accept: bool,
}

fn default_true() -> bool {
    true
}

impl Default for ShopContext {
    fn default() -> Self {
        Self {
            shop_name: "Tech With Ibrahim Studio".to_string(),
            owner_name: "Ibrahim".to_string(),
            address: "Dhaka, Bangladesh".to_string(),
            phone: "01700000000".to_string(),
            payment_numbers: PaymentNumbers {
                bkash: String::new(),
                nagad: String::new(),
                rocket: String::new(),
            },
            opening_hours: "9:00 AM - 10:00 PM".to_string(),
            weekly_off_day: "Friday".to_string(),
            services: vec![
                ShopServiceItem {
                    id: "bw-print".to_string(),
                    name: "B&W Print / Photocopy".to_string(),
                    price: "BDT 3 per page".to_string(),
                    enabled: true,
                    keywords: vec![
                        "print".to_string(),
                        "bw".to_string(),
                        "photocopy".to_string(),
                        "xerox".to_string(),
                        "প্রিন্ট".to_string(),
                        "ফটোকপি".to_string(),
                        "সাদাকালো".to_string(),
                    ],
                    notes: String::new(),
                },
                ShopServiceItem {
                    id: "color-print".to_string(),
                    name: "Color Print".to_string(),
                    price: "BDT 10 per page".to_string(),
                    enabled: true,
                    keywords: vec![
                        "color".to_string(),
                        "colour".to_string(),
                        "রঙিন".to_string(),
                        "কালার".to_string(),
                    ],
                    notes: String::new(),
                },
                ShopServiceItem {
                    id: "passport-photo".to_string(),
                    name: "Passport Photo (4 pcs)".to_string(),
                    price: "BDT 50".to_string(),
                    enabled: true,
                    keywords: vec![
                        "passport".to_string(),
                        "photo".to_string(),
                        "stamp".to_string(),
                        "পাসপোর্ট".to_string(),
                        "ছবি".to_string(),
                    ],
                    notes: "Ready in 5 minutes".to_string(),
                },
                ShopServiceItem {
                    id: "cv-compose".to_string(),
                    name: "CV Compose & Print".to_string(),
                    price: "BDT 80".to_string(),
                    enabled: true,
                    keywords: vec![
                        "cv".to_string(),
                        "resume".to_string(),
                        "biodata".to_string(),
                        "সিভি".to_string(),
                    ],
                    notes: String::new(),
                },
                ShopServiceItem {
                    id: "govt-job-apply".to_string(),
                    name: "Online Govt Job Apply".to_string(),
                    price: "BDT 50 service charge".to_string(),
                    enabled: true,
                    keywords: vec![
                        "job".to_string(),
                        "apply".to_string(),
                        "teletalk".to_string(),
                        "চাকরি".to_string(),
                        "আবেদন".to_string(),
                    ],
                    notes: String::new(),
                },
                ShopServiceItem {
                    id: "passport-apply".to_string(),
                    name: "E-Passport Online Application".to_string(),
                    price: "Not offered".to_string(),
                    enabled: false,
                    keywords: vec![
                        "e-passport".to_string(),
                        "passport apply".to_string(),
                        "পাসপোর্ট আবেদন".to_string(),
                    ],
                    notes: String::new(),
                },
            ],
            custom_rules:
                "Passport photos are ready in 5 minutes. We do not offer home delivery.".to_string(),
            reply_mode: "draft".to_string(),
            ai_provider: "local".to_string(),
            api_key: String::new(),
            model: String::new(),
            ollama_url: "http://127.0.0.1:11434".to_string(),
            auto_reply_on_accept: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomerIndexEntry {
    pub id: String,
    pub name: String,
    pub phone: String,
    pub folder_name: String,
    pub notes: String,
    pub created_at: String,
    pub updated_at: String,
    pub print_count: usize,
    pub file_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomerRecord {
    pub id: String,
    pub category: String, // "prints" | "whatsapp" | "exports" | "uploads"
    pub file_name: String,
    pub relative_path: String,
    pub full_path: String,
    pub mime_type: String,
    pub size_bytes: usize,
    #[serde(default)]
    pub tool_slug: Option<String>,
    #[serde(default)]
    pub paper_size: Option<String>,
    #[serde(default)]
    pub summary: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomerProfile {
    pub id: String,
    pub name: String,
    pub phone: String,
    pub folder_name: String,
    pub notes: String,
    pub created_at: String,
    pub updated_at: String,
    pub records: Vec<CustomerRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceInfo {
    pub workspace_path: String,
    pub customers_dir: String,
    pub total_customers: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomerDetail {
    pub profile: CustomerProfile,
    pub folder_path: String,
}

pub fn sanitize_windows_segment(raw: &str, fallback: &str, max_len: usize) -> String {
    let mut cleaned = String::with_capacity(raw.len());
    for ch in raw.chars() {
        if matches!(
            ch,
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*'
        ) || ch.is_control()
            || ch.is_whitespace()
        {
            cleaned.push('_');
        } else {
            cleaned.push(ch);
        }
    }

    let trimmed = cleaned.trim_matches(|c: char| c == '.' || c == ' ' || c == '_');
    let mut out: String = trimmed.chars().take(max_len).collect();
    if out.is_empty() {
        out = fallback.to_string();
    }

    let upper = out.to_ascii_uppercase();
    let is_reserved = matches!(
        upper.as_str(),
        "CON" | "PRN" | "AUX" | "NUL"
            | "COM1" | "COM2" | "COM3" | "COM4" | "COM5" | "COM6" | "COM7" | "COM8" | "COM9"
            | "LPT1" | "LPT2" | "LPT3" | "LPT4" | "LPT5" | "LPT6" | "LPT7" | "LPT8" | "LPT9"
    );
    if is_reserved {
        format!("_{out}")
    } else {
        out
    }
}

pub fn normalize_phone(raw: &str) -> String {
    let digits: String = raw
        .chars()
        .filter_map(|c| match c {
            '0'..='9' => Some(c),
            '০' => Some('0'),
            '১' => Some('1'),
            '২' => Some('2'),
            '৩' => Some('3'),
            '৪' => Some('4'),
            '৫' => Some('5'),
            '৬' => Some('6'),
            '৭' => Some('7'),
            '৮' => Some('8'),
            '৯' => Some('9'),
            _ => None,
        })
        .collect();
    if digits.len() == 13 && digits.starts_with("880") {
        format!("0{}", &digits[3..])
    } else {
        digits
    }
}

pub fn ensure_safe_child_path(base: &Path, candidate: &Path) -> Result<PathBuf, String> {
    if candidate
        .components()
        .any(|c| matches!(c, Component::ParentDir))
    {
        return Err("Path traversal is not allowed".to_string());
    }
    let base_canon = base
        .canonicalize()
        .map_err(|e| format!("Failed to resolve base directory: {e}"))?;
    let cand_canon = candidate
        .canonicalize()
        .map_err(|e| format!("Failed to resolve target path: {e}"))?;
    if !cand_canon.starts_with(&base_canon) {
        return Err("Access outside shop workspace is blocked".to_string());
    }
    Ok(cand_canon)
}

fn write_json_atomic<T: Serialize>(path: &Path, data: &T) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create parent dir: {e}"))?;
    }
    let json = serde_json::to_string_pretty(data)
        .map_err(|e| format!("Failed to serialize JSON: {e}"))?;
    let tmp = path.with_extension(format!("tmp.{}", Utc::now().timestamp_nanos_opt().unwrap_or(0)));
    fs::write(&tmp, json).map_err(|e| format!("Failed to write temp file: {e}"))?;
    fs::rename(&tmp, path).map_err(|e| format!("Failed to finalize file write: {e}"))?;
    Ok(())
}

fn read_json_or_default<T: for<'de> Deserialize<'de> + Default>(path: &Path) -> T {
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str::<T>(&s).ok())
        .unwrap_or_default()
}

pub fn default_workspace_path() -> PathBuf {
    dirs::document_dir()
        .or_else(dirs::home_dir)
        .unwrap_or_else(|| PathBuf::from("."))
        .join(DEFAULT_SHOP_FOLDER_NAME)
}

fn pointer_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let cfg_dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Failed to locate app config dir: {e}"))?;
    fs::create_dir_all(&cfg_dir).map_err(|e| format!("Failed to create app config dir: {e}"))?;
    Ok(cfg_dir.join(CONFIG_FILE_NAME))
}

pub fn resolve_workspace_root(app: &AppHandle) -> Result<PathBuf, String> {
    let pointer = pointer_file_path(app)?;
    let root = if pointer.exists() {
        let cfg: Option<ShopConfig> = fs::read_to_string(&pointer)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok());
        cfg.map(|c| PathBuf::from(c.workspace_path))
            .filter(|p| !p.as_os_str().is_empty())
            .unwrap_or_else(default_workspace_path)
    } else {
        let default_root = default_workspace_path();
        let cfg = ShopConfig {
            workspace_path: default_root.to_string_lossy().to_string(),
            updated_at: Utc::now().to_rfc3339(),
        };
        let _ = write_json_atomic(&pointer, &cfg);
        default_root
    };
    init_workspace_dirs(&root)?;
    Ok(root)
}

pub fn init_workspace_dirs(root: &Path) -> Result<(), String> {
    fs::create_dir_all(root.join(CUSTOMERS_DIR_NAME))
        .map_err(|e| format!("Failed to create shop Customers folder: {e}"))?;

    let index_path = root.join(CUSTOMERS_INDEX_FILE);
    if !index_path.exists() {
        let empty: Vec<CustomerIndexEntry> = Vec::new();
        write_json_atomic(&index_path, &empty)?;
    }

    let ctx_path = root.join(CONTEXT_FILE_NAME);
    if !ctx_path.exists() {
        write_json_atomic(&ctx_path, &ShopContext::default())?;
    }

    let cfg_path = root.join(CONFIG_FILE_NAME);
    if !cfg_path.exists() {
        let cfg = ShopConfig {
            workspace_path: root.to_string_lossy().to_string(),
            updated_at: Utc::now().to_rfc3339(),
        };
        write_json_atomic(&cfg_path, &cfg)?;
    }

    Ok(())
}

pub fn list_customers_in(root: &Path, query: &str) -> Result<Vec<CustomerIndexEntry>, String> {
    init_workspace_dirs(root)?;
    let index: Vec<CustomerIndexEntry> = read_json_or_default(&root.join(CUSTOMERS_INDEX_FILE));
    let q = query.trim().to_lowercase();
    if q.is_empty() {
        return Ok(index);
    }
    let q_digits = normalize_phone(&q);
    Ok(index
        .into_iter()
        .filter(|c| {
            c.name.to_lowercase().contains(&q)
                || c.phone.to_lowercase().contains(&q)
                || (!q_digits.is_empty() && c.phone.contains(&q_digits))
                || c.notes.to_lowercase().contains(&q)
        })
        .collect())
}

pub fn upsert_customer_in(
    root: &Path,
    id: Option<String>,
    name: String,
    phone: String,
    notes: String,
) -> Result<CustomerIndexEntry, String> {
    init_workspace_dirs(root)?;
    let clean_name = name.trim().to_string();
    let clean_phone = normalize_phone(&phone);
    if clean_name.is_empty() {
        return Err("Customer name is required".to_string());
    }

    let index_path = root.join(CUSTOMERS_INDEX_FILE);
    let mut index: Vec<CustomerIndexEntry> = read_json_or_default(&index_path);
    let now = Utc::now().to_rfc3339();

    let existing_pos = index.iter().position(|c| {
        if let Some(ref target_id) = id {
            c.id == *target_id
        } else {
            !clean_phone.is_empty() && normalize_phone(&c.phone) == clean_phone
        }
    });

    let entry = if let Some(pos) = existing_pos {
        let existing = &mut index[pos];
        existing.name = clean_name;
        if !clean_phone.is_empty() {
            existing.phone = clean_phone;
        }
        existing.notes = notes.trim().to_string();
        existing.updated_at = now.clone();
        existing.clone()
    } else {
        let cid = id.unwrap_or_else(|| {
            if !clean_phone.is_empty() {
                format!("cust_{clean_phone}")
            } else {
                format!("cust_{}", Utc::now().timestamp_millis())
            }
        });
        let folder_base = if !clean_phone.is_empty() {
            format!(
                "{}_{}",
                sanitize_windows_segment(&clean_name, "Customer", 48),
                sanitize_windows_segment(&clean_phone, "000", 20)
            )
        } else {
            sanitize_windows_segment(&clean_name, "Customer", 60)
        };
        let mut folder_name = folder_base.clone();
        let mut suffix = 2usize;
        while index.iter().any(|c| c.folder_name.eq_ignore_ascii_case(&folder_name)) {
            folder_name = format!("{folder_base}_{suffix}");
            suffix += 1;
        }
        let created = CustomerIndexEntry {
            id: cid,
            name: clean_name,
            phone: clean_phone,
            folder_name,
            notes: notes.trim().to_string(),
            created_at: now.clone(),
            updated_at: now.clone(),
            print_count: 0,
            file_count: 0,
        };
        index.insert(0, created.clone());
        created
    };

    let folder_path = root.join(CUSTOMERS_DIR_NAME).join(&entry.folder_name);
    for sub in ["Prints", "WhatsApp", "Exports", "Uploads"] {
        fs::create_dir_all(folder_path.join(sub))
            .map_err(|e| format!("Failed to create customer subfolder {sub}: {e}"))?;
    }

    let profile_path = folder_path.join("profile.json");
    let mut profile: CustomerProfile = if profile_path.exists() {
        read_json_or_default(&profile_path)
    } else {
        CustomerProfile {
            id: entry.id.clone(),
            name: entry.name.clone(),
            phone: entry.phone.clone(),
            folder_name: entry.folder_name.clone(),
            notes: entry.notes.clone(),
            created_at: entry.created_at.clone(),
            updated_at: now.clone(),
            records: Vec::new(),
        }
    };
    profile.name = entry.name.clone();
    profile.phone = entry.phone.clone();
    profile.notes = entry.notes.clone();
    profile.updated_at = now;

    write_json_atomic(&profile_path, &profile)?;
    write_json_atomic(&index_path, &index)?;
    Ok(entry)
}

pub fn get_or_create_walk_in(root: &Path) -> Result<CustomerIndexEntry, String> {
    upsert_customer_in(
        root,
        Some(WALK_IN_ID.to_string()),
        "Walk-In General".to_string(),
        String::new(),
        "Default folder for prints when no customer profile is selected".to_string(),
    )
}

pub fn get_customer_detail_in(root: &Path, customer_id: &str) -> Result<CustomerDetail, String> {
    init_workspace_dirs(root)?;
    let index: Vec<CustomerIndexEntry> = read_json_or_default(&root.join(CUSTOMERS_INDEX_FILE));
    let entry = index
        .into_iter()
        .find(|c| c.id == customer_id)
        .ok_or_else(|| "Customer not found".to_string())?;
    let folder_path = root.join(CUSTOMERS_DIR_NAME).join(&entry.folder_name);
    let profile: CustomerProfile = read_json_or_default(&folder_path.join("profile.json"));
    Ok(CustomerDetail {
        profile,
        folder_path: folder_path.to_string_lossy().to_string(),
    })
}

#[allow(clippy::too_many_arguments)]
pub fn save_customer_record_in(
    root: &Path,
    customer_id: Option<String>,
    category: &str,
    file_name: &str,
    bytes: &[u8],
    mime_type: &str,
    tool_slug: Option<String>,
    paper_size: Option<String>,
    summary: Option<String>,
) -> Result<CustomerRecord, String> {
    init_workspace_dirs(root)?;
    let sub_dir = match category {
        "prints" => "Prints",
        "whatsapp" => "WhatsApp",
        "exports" => "Exports",
        "uploads" => "Uploads",
        _ => return Err(format!("Invalid record category: {category}")),
    };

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

    let folder_path = root.join(CUSTOMERS_DIR_NAME).join(&target_entry.folder_name);
    let dest_dir = folder_path.join(sub_dir);
    fs::create_dir_all(&dest_dir).map_err(|e| format!("Failed to create target folder: {e}"))?;

    let safe_file = sanitize_windows_segment(file_name, "file.bin", 120);
    let stamped_name = format!(
        "{}_{}",
        Utc::now().format("%Y-%m-%d_%H-%M-%S"),
        safe_file
    );
    let full_path = dest_dir.join(&stamped_name);
    fs::write(&full_path, bytes).map_err(|e| format!("Failed to save file: {e}"))?;

    let now = Utc::now().to_rfc3339();
    let record = CustomerRecord {
        id: format!("rec_{}", Utc::now().timestamp_nanos_opt().unwrap_or(0)),
        category: category.to_string(),
        file_name: stamped_name.clone(),
        relative_path: format!("{sub_dir}\\{stamped_name}"),
        full_path: full_path.to_string_lossy().to_string(),
        mime_type: mime_type.to_string(),
        size_bytes: bytes.len(),
        tool_slug,
        paper_size,
        summary,
        created_at: now.clone(),
    };

    let profile_path = folder_path.join("profile.json");
    let mut profile: CustomerProfile = read_json_or_default(&profile_path);
    profile.records.insert(0, record.clone());
    profile.updated_at = now.clone();
    write_json_atomic(&profile_path, &profile)?;

    let index_path = root.join(CUSTOMERS_INDEX_FILE);
    let mut index: Vec<CustomerIndexEntry> = read_json_or_default(&index_path);
    if let Some(entry) = index.iter_mut().find(|c| c.id == target_entry.id) {
        entry.print_count = profile.records.iter().filter(|r| r.category == "prints").count();
        entry.file_count = profile.records.len();
        entry.updated_at = now;
        write_json_atomic(&index_path, &index)?;
    }

    Ok(record)
}

pub fn delete_customer_in(root: &Path, customer_id: &str) -> Result<(), String> {
    init_workspace_dirs(root)?;
    let index_path = root.join(CUSTOMERS_INDEX_FILE);
    let mut index: Vec<CustomerIndexEntry> = read_json_or_default(&index_path);
    if let Some(pos) = index.iter().position(|c| c.id == customer_id) {
        let removed = index.remove(pos);
        let folder = root.join(CUSTOMERS_DIR_NAME).join(&removed.folder_name);
        if folder.exists() {
            let safe = ensure_safe_child_path(&root.join(CUSTOMERS_DIR_NAME), &folder)?;
            fs::remove_dir_all(safe).map_err(|e| format!("Failed to delete customer folder: {e}"))?;
        }
        write_json_atomic(&index_path, &index)?;
    }
    Ok(())
}

// --- Tauri IPC Commands ---

#[tauri::command]
pub fn get_shop_workspace(app: AppHandle) -> Result<WorkspaceInfo, String> {
    let root = resolve_workspace_root(&app)?;
    let customers = list_customers_in(&root, "")?;
    Ok(WorkspaceInfo {
        workspace_path: root.to_string_lossy().to_string(),
        customers_dir: root.join(CUSTOMERS_DIR_NAME).to_string_lossy().to_string(),
        total_customers: customers.len(),
    })
}

#[tauri::command]
pub fn set_shop_workspace(app: AppHandle, path: String) -> Result<WorkspaceInfo, String> {
    let new_root = PathBuf::from(path.trim());
    if new_root.as_os_str().is_empty() {
        return Err("Workspace path cannot be empty".to_string());
    }
    init_workspace_dirs(&new_root)?;
    let pointer = pointer_file_path(&app)?;
    let cfg = ShopConfig {
        workspace_path: new_root.to_string_lossy().to_string(),
        updated_at: Utc::now().to_rfc3339(),
    };
    write_json_atomic(&pointer, &cfg)?;
    let customers = list_customers_in(&new_root, "")?;
    Ok(WorkspaceInfo {
        workspace_path: new_root.to_string_lossy().to_string(),
        customers_dir: new_root.join(CUSTOMERS_DIR_NAME).to_string_lossy().to_string(),
        total_customers: customers.len(),
    })
}

#[tauri::command]
pub fn list_customers(app: AppHandle, query: Option<String>) -> Result<Vec<CustomerIndexEntry>, String> {
    let root = resolve_workspace_root(&app)?;
    list_customers_in(&root, query.as_deref().unwrap_or(""))
}

#[tauri::command]
pub fn upsert_customer(
    app: AppHandle,
    id: Option<String>,
    name: String,
    phone: String,
    notes: Option<String>,
) -> Result<CustomerIndexEntry, String> {
    let root = resolve_workspace_root(&app)?;
    upsert_customer_in(&root, id, name, phone, notes.unwrap_or_default())
}

#[tauri::command]
pub fn delete_customer(app: AppHandle, customer_id: String) -> Result<(), String> {
    let root = resolve_workspace_root(&app)?;
    delete_customer_in(&root, &customer_id)
}

#[tauri::command]
pub fn get_customer_detail(app: AppHandle, customer_id: String) -> Result<CustomerDetail, String> {
    let root = resolve_workspace_root(&app)?;
    get_customer_detail_in(&root, &customer_id)
}

#[tauri::command]
pub fn save_customer_print(
    app: AppHandle,
    customer_id: Option<String>,
    tool_slug: String,
    paper_size: String,
    html_snapshot: String,
    summary: Option<String>,
) -> Result<CustomerRecord, String> {
    let root = resolve_workspace_root(&app)?;
    let file_name = format!("{}_{}.html", tool_slug, paper_size);
    save_customer_record_in(
        &root,
        customer_id,
        "prints",
        &file_name,
        html_snapshot.as_bytes(),
        "text/html",
        Some(tool_slug),
        Some(paper_size),
        summary,
    )
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub fn save_customer_file(
    app: AppHandle,
    customer_id: Option<String>,
    category: String,
    file_name: String,
    base64_data: String,
    mime_type: String,
    tool_slug: Option<String>,
    summary: Option<String>,
) -> Result<CustomerRecord, String> {
    let root = resolve_workspace_root(&app)?;
    let clean_b64 = base64_data
        .split_once(',')
        .map(|(_, b)| b)
        .unwrap_or(&base64_data);
    let bytes = BASE64
        .decode(clean_b64.trim())
        .map_err(|e| format!("Invalid base64 payload: {e}"))?;
    save_customer_record_in(
        &root,
        customer_id,
        &category,
        &file_name,
        &bytes,
        &mime_type,
        tool_slug,
        None,
        summary,
    )
}

#[tauri::command]
pub fn read_customer_file_text(app: AppHandle, full_path: String) -> Result<String, String> {
    let root = resolve_workspace_root(&app)?;
    let safe = ensure_safe_child_path(&root, Path::new(&full_path))?;
    fs::read_to_string(safe).map_err(|e| format!("Failed to read file: {e}"))
}

#[tauri::command]
pub fn read_customer_file_base64(app: AppHandle, full_path: String) -> Result<String, String> {
    let root = resolve_workspace_root(&app)?;
    let safe = ensure_safe_child_path(&root, Path::new(&full_path))?;
    let bytes = fs::read(safe).map_err(|e| format!("Failed to read file: {e}"))?;
    Ok(BASE64.encode(bytes))
}

#[tauri::command]
pub fn open_path_in_explorer(app: AppHandle, path: String) -> Result<(), String> {
    let root = resolve_workspace_root(&app)?;
    let target = Path::new(&path);
    let safe = ensure_safe_child_path(&root, target)?;
    #[cfg(target_os = "windows")]
    {
        if safe.is_file() {
            std::process::Command::new("explorer")
                .args(["/select,", &safe.to_string_lossy()])
                .spawn()
                .map_err(|e| format!("Failed to open Explorer: {e}"))?;
        } else {
            std::process::Command::new("explorer")
                .arg(&safe)
                .spawn()
                .map_err(|e| format!("Failed to open Explorer: {e}"))?;
        }
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = safe;
        Err("Explorer integration is available on Windows".to_string())
    }
}

#[tauri::command]
pub fn get_shop_context(app: AppHandle) -> Result<ShopContext, String> {
    let root = resolve_workspace_root(&app)?;
    let path = root.join(CONTEXT_FILE_NAME);
    if !path.exists() {
        let def = ShopContext::default();
        write_json_atomic(&path, &def)?;
        return Ok(def);
    }
    let raw = fs::read_to_string(&path).map_err(|e| format!("Failed to read shop context: {e}"))?;
    serde_json::from_str::<ShopContext>(&raw)
        .map_err(|e| format!("Invalid shop context JSON: {e}"))
}

#[tauri::command]
pub fn save_shop_context(app: AppHandle, context: ShopContext) -> Result<ShopContext, String> {
    let root = resolve_workspace_root(&app)?;
    let path = root.join(CONTEXT_FILE_NAME);
    write_json_atomic(&path, &context)?;
    Ok(context)
}

#[tauri::command]
pub fn send_desktop_notification(app: AppHandle, title: String, body: String) -> Result<(), String> {
    use tauri_plugin_notification::NotificationExt;
    app.notification()
        .builder()
        .title(&title)
        .body(&body)
        .show()
        .map_err(|e| format!("Failed to show notification: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn sanitizes_windows_folder_names_and_reserved() {
        assert_eq!(sanitize_windows_segment("Rahim Uddin: VIP?", "Cust", 40), "Rahim_Uddin__VIP");
        assert_eq!(sanitize_windows_segment("CON", "Cust", 40), "_CON");
        assert_eq!(sanitize_windows_segment("   ... ", "Customer", 40), "Customer");
    }

    #[test]
    fn normalizes_bangladesh_phone_numbers() {
        assert_eq!(normalize_phone("+880 1712-345678"), "01712345678");
        assert_eq!(normalize_phone("০১৭১২৩৪৫৬৭৮"), "01712345678");
        assert_eq!(normalize_phone("01899-001122"), "01899001122");
    }

    #[test]
    fn creates_workspace_customer_and_archives_print() {
        let dir = tempdir().unwrap();
        let root = dir.path().join("Shop");
        init_workspace_dirs(&root).unwrap();
        assert!(root.join(CUSTOMERS_DIR_NAME).exists());
        assert!(root.join(CONTEXT_FILE_NAME).exists());

        let cust = upsert_customer_in(
            &root,
            None,
            "Karim Ahmed".to_string(),
            "+8801711223344".to_string(),
            "Regular studio customer".to_string(),
        )
        .unwrap();
        assert_eq!(cust.phone, "01711223344");
        assert_eq!(cust.folder_name, "Karim_Ahmed_01711223344");

        let by_digits = list_customers_in(&root, "3344").unwrap();
        assert_eq!(by_digits.len(), 1);
        assert_eq!(by_digits[0].id, cust.id);

        let rec = save_customer_record_in(
            &root,
            Some(cust.id.clone()),
            "prints",
            "photo-print-sheet_4R.html",
            b"<html><body>Print</body></html>",
            "text/html",
            Some("photo-print-sheet".to_string()),
            Some("4R".to_string()),
            Some("4 Passport + 4 Stamp".to_string()),
        )
        .unwrap();
        assert!(Path::new(&rec.full_path).exists());

        let detail = get_customer_detail_in(&root, &cust.id).unwrap();
        assert_eq!(detail.profile.records.len(), 1);
        assert_eq!(detail.profile.records[0].category, "prints");

        let outside = dir.path().join("secret.txt");
        fs::write(&outside, "nope").unwrap();
        assert!(ensure_safe_child_path(&root, &outside).is_err());
    }
}
