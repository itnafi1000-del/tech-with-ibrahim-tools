use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::fs;
use std::path::{Component, Path, PathBuf};
use tauri::{AppHandle, Manager};

const DEFAULT_SHOP_FOLDER_NAME: &str = "Tech With Ibrahim Shop";
const CONFIG_FILE_NAME: &str = "shop-config.json";
const CONTEXT_FILE_NAME: &str = "shop-context.json";
pub(crate) const CUSTOMERS_INDEX_FILE: &str = "customers-index.json";
pub(crate) const CUSTOMERS_DIR_NAME: &str = "Customers";
const WALK_IN_ID: &str = "walk_in_general";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShopConfig {
    pub workspace_path: String,
    #[serde(default)]
    pub setup_completed: bool,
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
    #[serde(default = "default_true")]
    pub require_customer_confirm: bool,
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
            require_customer_confirm: true,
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
    #[serde(default)]
    pub total_bytes: u64,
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
    pub sha256: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub pinned: bool,
    #[serde(default)]
    pub notes: String,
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
    pub total_files: usize,
    pub total_bytes: u64,
    pub setup_completed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomerDetail {
    pub profile: CustomerProfile,
    pub folder_path: String,
    pub total_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GlobalFileHit {
    pub customer_id: String,
    pub customer_name: String,
    pub customer_phone: String,
    pub folder_name: String,
    pub record: CustomerRecord,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RescanSummary {
    pub customers_scanned: usize,
    pub files_added: usize,
    pub stale_removed: usize,
    pub total_files: usize,
    pub total_bytes: u64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OnboardingInput {
    pub shop_name: String,
    pub owner_name: String,
    pub address: String,
    pub phone: String,
    #[serde(default)]
    pub bkash: String,
    #[serde(default)]
    pub nagad: String,
    #[serde(default)]
    pub opening_hours: String,
    #[serde(default)]
    pub weekly_off_day: String,
    #[serde(default)]
    pub workspace_path: Option<String>,
}

pub fn sha256_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    let result = hasher.finalize();
    result.iter().map(|b| format!("{b:02x}")).collect()
}

pub fn sanitize_windows_segment(raw: &str, fallback: &str, max_len: usize) -> String {
    let mut cleaned = String::with_capacity(raw.len());
    for ch in raw.chars() {
        if matches!(ch, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*')
            || ch.is_control()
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
        "CON"
            | "PRN"
            | "AUX"
            | "NUL"
            | "COM1"
            | "COM2"
            | "COM3"
            | "COM4"
            | "COM5"
            | "COM6"
            | "COM7"
            | "COM8"
            | "COM9"
            | "LPT1"
            | "LPT2"
            | "LPT3"
            | "LPT4"
            | "LPT5"
            | "LPT6"
            | "LPT7"
            | "LPT8"
            | "LPT9"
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

pub(crate) fn guess_mime(file_name: &str) -> String {
    let lower = file_name.to_ascii_lowercase();
    if lower.ends_with(".pdf") {
        "application/pdf"
    } else if lower.ends_with(".html") || lower.ends_with(".htm") {
        "text/html"
    } else if lower.ends_with(".png") {
        "image/png"
    } else if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
        "image/jpeg"
    } else if lower.ends_with(".webp") {
        "image/webp"
    } else if lower.ends_with(".svg") {
        "image/svg+xml"
    } else if lower.ends_with(".docx") {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    } else if lower.ends_with(".xlsx") {
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    } else if lower.ends_with(".txt") {
        "text/plain"
    } else {
        "application/octet-stream"
    }
    .to_string()
}

pub fn strip_extended_prefix(path: &Path) -> PathBuf {
    let raw = path.to_string_lossy();
    if let Some(rest) = raw.strip_prefix(r"\\?\UNC\") {
        PathBuf::from(format!(r"\\{rest}"))
    } else if let Some(rest) = raw.strip_prefix(r"\\?\") {
        PathBuf::from(rest)
    } else {
        path.to_path_buf()
    }
}

pub fn ensure_safe_child_path(base: &Path, candidate: &Path) -> Result<PathBuf, String> {
    if candidate
        .components()
        .any(|c| matches!(c, Component::ParentDir))
    {
        return Err("Path traversal is not allowed".to_string());
    }
    let base_canon = strip_extended_prefix(
        &base
            .canonicalize()
            .map_err(|e| format!("Failed to resolve base directory: {e}"))?,
    );
    let cand_canon = strip_extended_prefix(
        &candidate
            .canonicalize()
            .map_err(|e| format!("Failed to resolve target path: {e}"))?,
    );
    if !cand_canon.starts_with(&base_canon) {
        return Err("Access outside shop workspace is blocked".to_string());
    }
    Ok(cand_canon)
}

pub(crate) fn write_json_atomic<T: Serialize>(path: &Path, data: &T) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create parent dir: {e}"))?;
    }
    let json = serde_json::to_string_pretty(data)
        .map_err(|e| format!("Failed to serialize JSON: {e}"))?;
    let tmp = path.with_extension(format!(
        "tmp.{}",
        Utc::now().timestamp_nanos_opt().unwrap_or(0)
    ));
    fs::write(&tmp, json).map_err(|e| format!("Failed to write temp file: {e}"))?;
    fs::rename(&tmp, path).map_err(|e| format!("Failed to finalize file write: {e}"))?;
    Ok(())
}

pub(crate) fn read_json_or_default<T: for<'de> Deserialize<'de> + Default>(path: &Path) -> T {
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

fn read_pointer_config(app: &AppHandle) -> ShopConfig {
    let Ok(pointer) = pointer_file_path(app) else {
        return ShopConfig {
            workspace_path: default_workspace_path().to_string_lossy().to_string(),
            setup_completed: false,
            updated_at: Utc::now().to_rfc3339(),
        };
    };
    if pointer.exists() {
        if let Some(cfg) = fs::read_to_string(&pointer)
            .ok()
            .and_then(|s| serde_json::from_str::<ShopConfig>(&s).ok())
        {
            if !cfg.workspace_path.is_empty() {
                return cfg;
            }
        }
    }
    let default_cfg = ShopConfig {
        workspace_path: default_workspace_path().to_string_lossy().to_string(),
        setup_completed: false,
        updated_at: Utc::now().to_rfc3339(),
    };
    let _ = write_json_atomic(&pointer, &default_cfg);
    default_cfg
}

pub fn resolve_workspace_root(app: &AppHandle) -> Result<PathBuf, String> {
    let cfg = read_pointer_config(app);
    let root = strip_extended_prefix(&PathBuf::from(&cfg.workspace_path));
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
            setup_completed: false,
            updated_at: Utc::now().to_rfc3339(),
        };
        write_json_atomic(&cfg_path, &cfg)?;
    }

    Ok(())
}

fn category_to_subdir(category: &str) -> Result<&'static str, String> {
    match category {
        "prints" => Ok("Prints"),
        "whatsapp" => Ok("WhatsApp"),
        "exports" => Ok("Exports"),
        "uploads" => Ok("Uploads"),
        _ => Err(format!("Invalid record category: {category}")),
    }
}

pub(crate) fn recalc_entry_stats(entry: &mut CustomerIndexEntry, records: &[CustomerRecord]) {
    entry.print_count = records.iter().filter(|r| r.category == "prints").count();
    entry.file_count = records.len();
    entry.total_bytes = records.iter().map(|r| r.size_bytes as u64).sum();
}

pub(crate) fn sort_records(records: &mut [CustomerRecord]) {
    records.sort_by(|a, b| {
        b.pinned
            .cmp(&a.pinned)
            .then_with(|| b.created_at.cmp(&a.created_at))
    });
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
        while index
            .iter()
            .any(|c| c.folder_name.eq_ignore_ascii_case(&folder_name))
        {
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
            total_bytes: 0,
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
    let mut profile: CustomerProfile = read_json_or_default(&folder_path.join("profile.json"));
    sort_records(&mut profile.records);
    let total_bytes: u64 = profile.records.iter().map(|r| r.size_bytes as u64).sum();
    Ok(CustomerDetail {
        profile,
        folder_path: folder_path.to_string_lossy().to_string(),
        total_bytes,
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
    let sub_dir = category_to_subdir(category)?;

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

    let digest = sha256_hex(bytes);
    let profile_path = folder_path.join("profile.json");
    let mut profile: CustomerProfile = read_json_or_default(&profile_path);

    // SHA-256 deduplication inside same customer & category
    if let Some(existing) = profile.records.iter().find(|r| {
        r.category == category
            && !r.sha256.is_empty()
            && r.sha256 == digest
            && Path::new(&r.full_path).exists()
    }) {
        return Ok(existing.clone());
    }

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
        sha256: digest,
        tags: Vec::new(),
        pinned: false,
        notes: String::new(),
        tool_slug,
        paper_size,
        summary,
        created_at: now.clone(),
    };

    profile.records.insert(0, record.clone());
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

    Ok(record)
}

#[allow(clippy::too_many_arguments)]
pub fn update_customer_record_in(
    root: &Path,
    customer_id: &str,
    record_id: &str,
    new_file_name: Option<String>,
    tags: Option<Vec<String>>,
    pinned: Option<bool>,
    notes: Option<String>,
) -> Result<CustomerRecord, String> {
    init_workspace_dirs(root)?;
    let index_path = root.join(CUSTOMERS_INDEX_FILE);
    let index: Vec<CustomerIndexEntry> = read_json_or_default(&index_path);
    let entry = index
        .iter()
        .find(|c| c.id == customer_id)
        .ok_or_else(|| "Customer not found".to_string())?;
    let folder_path = root.join(CUSTOMERS_DIR_NAME).join(&entry.folder_name);
    let profile_path = folder_path.join("profile.json");
    let mut profile: CustomerProfile = read_json_or_default(&profile_path);

    let rec = profile
        .records
        .iter_mut()
        .find(|r| r.id == record_id)
        .ok_or_else(|| "File record not found".to_string())?;

    if let Some(raw_name) = new_file_name {
        let trimmed = raw_name.trim();
        if !trimmed.is_empty() && trimmed != rec.file_name {
            let old_path = PathBuf::from(&rec.full_path);
            let orig_ext = old_path
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| format!(".{e}"))
                .unwrap_or_default();
            let mut safe = sanitize_windows_segment(trimmed, "file", 120);
            if !orig_ext.is_empty()
                && !safe
                    .to_ascii_lowercase()
                    .ends_with(&orig_ext.to_ascii_lowercase())
            {
                safe.push_str(&orig_ext);
            }
            let sub_dir = category_to_subdir(&rec.category)?;
            let new_path = folder_path.join(sub_dir).join(&safe);
            if old_path.exists() {
                let safe_old = ensure_safe_child_path(&folder_path, &old_path)?;
                fs::rename(&safe_old, &new_path)
                    .map_err(|e| format!("Failed to rename file: {e}"))?;
            }
            rec.file_name = safe.clone();
            rec.relative_path = format!("{sub_dir}\\{safe}");
            rec.full_path = new_path.to_string_lossy().to_string();
        }
    }

    if let Some(t) = tags {
        rec.tags = t
            .into_iter()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();
    }
    if let Some(p) = pinned {
        rec.pinned = p;
    }
    if let Some(n) = notes {
        rec.notes = n.trim().to_string();
    }

    let updated = rec.clone();
    sort_records(&mut profile.records);
    profile.updated_at = Utc::now().to_rfc3339();
    write_json_atomic(&profile_path, &profile)?;
    Ok(updated)
}

pub fn delete_customer_record_in(
    root: &Path,
    customer_id: &str,
    record_id: &str,
) -> Result<(), String> {
    init_workspace_dirs(root)?;
    let index_path = root.join(CUSTOMERS_INDEX_FILE);
    let mut index: Vec<CustomerIndexEntry> = read_json_or_default(&index_path);
    let entry_pos = index
        .iter()
        .position(|c| c.id == customer_id)
        .ok_or_else(|| "Customer not found".to_string())?;
    let folder_path = root
        .join(CUSTOMERS_DIR_NAME)
        .join(&index[entry_pos].folder_name);
    let profile_path = folder_path.join("profile.json");
    let mut profile: CustomerProfile = read_json_or_default(&profile_path);

    if let Some(pos) = profile.records.iter().position(|r| r.id == record_id) {
        let removed = profile.records.remove(pos);
        let p = Path::new(&removed.full_path);
        if p.exists() {
            let safe = ensure_safe_child_path(&folder_path, p)?;
            fs::remove_file(safe).map_err(|e| format!("Failed to delete file: {e}"))?;
        }
        profile.updated_at = Utc::now().to_rfc3339();
        write_json_atomic(&profile_path, &profile)?;
        recalc_entry_stats(&mut index[entry_pos], &profile.records);
        index[entry_pos].updated_at = profile.updated_at.clone();
        write_json_atomic(&index_path, &index)?;
    }
    Ok(())
}

pub fn move_customer_record_in(
    root: &Path,
    from_customer_id: &str,
    to_customer_id: &str,
    record_id: &str,
) -> Result<CustomerRecord, String> {
    if from_customer_id == to_customer_id {
        return Err("Source and destination customers must differ".to_string());
    }
    init_workspace_dirs(root)?;
    let index_path = root.join(CUSTOMERS_INDEX_FILE);
    let mut index: Vec<CustomerIndexEntry> = read_json_or_default(&index_path);
    let from_pos = index
        .iter()
        .position(|c| c.id == from_customer_id)
        .ok_or_else(|| "Source customer not found".to_string())?;
    let to_pos = index
        .iter()
        .position(|c| c.id == to_customer_id)
        .ok_or_else(|| "Destination customer not found".to_string())?;

    let from_folder = root
        .join(CUSTOMERS_DIR_NAME)
        .join(&index[from_pos].folder_name);
    let to_folder = root
        .join(CUSTOMERS_DIR_NAME)
        .join(&index[to_pos].folder_name);

    let from_profile_path = from_folder.join("profile.json");
    let to_profile_path = to_folder.join("profile.json");
    let mut from_profile: CustomerProfile = read_json_or_default(&from_profile_path);
    let mut to_profile: CustomerProfile = read_json_or_default(&to_profile_path);

    let rec_pos = from_profile
        .records
        .iter()
        .position(|r| r.id == record_id)
        .ok_or_else(|| "Record not found in source customer".to_string())?;
    let mut rec = from_profile.records.remove(rec_pos);

    let sub_dir = category_to_subdir(&rec.category)?;
    let dest_dir = to_folder.join(sub_dir);
    fs::create_dir_all(&dest_dir).map_err(|e| format!("Failed to create destination folder: {e}"))?;
    let dest_path = dest_dir.join(&rec.file_name);

    let src_path = PathBuf::from(&rec.full_path);
    if src_path.exists() {
        let safe_src = ensure_safe_child_path(&from_folder, &src_path)?;
        if fs::rename(&safe_src, &dest_path).is_err() {
            fs::copy(&safe_src, &dest_path)
                .map_err(|e| format!("Failed to move file: {e}"))?;
            let _ = fs::remove_file(&safe_src);
        }
    }

    rec.full_path = dest_path.to_string_lossy().to_string();
    rec.relative_path = format!("{sub_dir}\\{}", rec.file_name);
    let moved = rec.clone();

    to_profile.records.insert(0, rec);
    sort_records(&mut to_profile.records);

    let now = Utc::now().to_rfc3339();
    from_profile.updated_at = now.clone();
    to_profile.updated_at = now.clone();
    write_json_atomic(&from_profile_path, &from_profile)?;
    write_json_atomic(&to_profile_path, &to_profile)?;

    recalc_entry_stats(&mut index[from_pos], &from_profile.records);
    index[from_pos].updated_at = now.clone();
    recalc_entry_stats(&mut index[to_pos], &to_profile.records);
    index[to_pos].updated_at = now;
    write_json_atomic(&index_path, &index)?;

    Ok(moved)
}

pub fn merge_customers_in(
    root: &Path,
    source_id: &str,
    target_id: &str,
) -> Result<CustomerIndexEntry, String> {
    if source_id == target_id {
        return Err("Cannot merge a customer into itself".to_string());
    }
    let detail = get_customer_detail_in(root, source_id)?;
    let rec_ids: Vec<String> = detail.profile.records.into_iter().map(|r| r.id).collect();
    for rid in rec_ids {
        let _ = move_customer_record_in(root, source_id, target_id, &rid);
    }
    delete_customer_in(root, source_id)?;
    let index: Vec<CustomerIndexEntry> = read_json_or_default(&root.join(CUSTOMERS_INDEX_FILE));
    index
        .into_iter()
        .find(|c| c.id == target_id)
        .ok_or_else(|| "Target customer not found".to_string())
}

pub fn rescan_shop_workspace_in(root: &Path) -> Result<RescanSummary, String> {
    init_workspace_dirs(root)?;
    let index_path = root.join(CUSTOMERS_INDEX_FILE);
    let mut index: Vec<CustomerIndexEntry> = read_json_or_default(&index_path);
    let mut files_added = 0usize;
    let mut stale_removed = 0usize;
    let mut total_files = 0usize;
    let mut total_bytes = 0u64;

    for entry in index.iter_mut() {
        let folder = root.join(CUSTOMERS_DIR_NAME).join(&entry.folder_name);
        if !folder.exists() {
            continue;
        }
        let profile_path = folder.join("profile.json");
        let mut profile: CustomerProfile = read_json_or_default(&profile_path);

        let before = profile.records.len();
        profile.records.retain(|r| Path::new(&r.full_path).exists());
        stale_removed += before.saturating_sub(profile.records.len());

        let mut known_paths: HashSet<String> = profile
            .records
            .iter()
            .map(|r| r.full_path.to_lowercase())
            .collect();

        for (cat, sub) in [
            ("prints", "Prints"),
            ("whatsapp", "WhatsApp"),
            ("exports", "Exports"),
            ("uploads", "Uploads"),
        ] {
            let sub_path = folder.join(sub);
            if !sub_path.exists() {
                continue;
            }
            if let Ok(read_dir) = fs::read_dir(&sub_path) {
                for item in read_dir.flatten() {
                    let p = item.path();
                    if !p.is_file() {
                        continue;
                    }
                    let full_str = p.to_string_lossy().to_string();
                    if known_paths.contains(&full_str.to_lowercase()) {
                        continue;
                    }
                    let file_name = item.file_name().to_string_lossy().to_string();
                    let bytes = fs::read(&p).unwrap_or_default();
                    let rec = CustomerRecord {
                        id: format!("rec_{}", Utc::now().timestamp_nanos_opt().unwrap_or(0)),
                        category: cat.to_string(),
                        file_name: file_name.clone(),
                        relative_path: format!("{sub}\\{file_name}"),
                        full_path: full_str.clone(),
                        mime_type: guess_mime(&file_name),
                        size_bytes: bytes.len(),
                        sha256: sha256_hex(&bytes),
                        tags: Vec::new(),
                        pinned: false,
                        notes: "Discovered by folder sync".to_string(),
                        tool_slug: None,
                        paper_size: None,
                        summary: Some("Imported from disk".to_string()),
                        created_at: Utc::now().to_rfc3339(),
                    };
                    known_paths.insert(full_str.to_lowercase());
                    profile.records.push(rec);
                    files_added += 1;
                }
            }
        }

        sort_records(&mut profile.records);
        recalc_entry_stats(entry, &profile.records);
        total_files += entry.file_count;
        total_bytes += entry.total_bytes;
        profile.updated_at = Utc::now().to_rfc3339();
        let _ = write_json_atomic(&profile_path, &profile);
    }

    write_json_atomic(&index_path, &index)?;
    Ok(RescanSummary {
        customers_scanned: index.len(),
        files_added,
        stale_removed,
        total_files,
        total_bytes,
    })
}

pub fn search_all_customer_files_in(root: &Path, query: &str) -> Result<Vec<GlobalFileHit>, String> {
    init_workspace_dirs(root)?;
    let q = query.trim().to_lowercase();
    let index: Vec<CustomerIndexEntry> = read_json_or_default(&root.join(CUSTOMERS_INDEX_FILE));
    let mut hits: Vec<GlobalFileHit> = Vec::new();

    for entry in index {
        let folder = root.join(CUSTOMERS_DIR_NAME).join(&entry.folder_name);
        let profile: CustomerProfile = read_json_or_default(&folder.join("profile.json"));
        for rec in profile.records {
            let matches = if q.is_empty() {
                true
            } else {
                rec.file_name.to_lowercase().contains(&q)
                    || entry.name.to_lowercase().contains(&q)
                    || entry.phone.to_lowercase().contains(&q)
                    || rec.tags.iter().any(|t| t.to_lowercase().contains(&q))
                    || rec
                        .tool_slug
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&q)
                    || rec
                        .summary
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&q)
                    || rec.notes.to_lowercase().contains(&q)
            };
            if matches {
                hits.push(GlobalFileHit {
                    customer_id: entry.id.clone(),
                    customer_name: entry.name.clone(),
                    customer_phone: entry.phone.clone(),
                    folder_name: entry.folder_name.clone(),
                    record: rec,
                });
            }
        }
    }

    hits.sort_by(|a, b| {
        b.record
            .pinned
            .cmp(&a.record.pinned)
            .then_with(|| b.record.created_at.cmp(&a.record.created_at))
    });
    hits.truncate(200);
    Ok(hits)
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
            fs::remove_dir_all(safe)
                .map_err(|e| format!("Failed to delete customer folder: {e}"))?;
        }
        write_json_atomic(&index_path, &index)?;
    }
    Ok(())
}

// --- Tauri IPC Commands ---

#[tauri::command]
pub fn get_shop_workspace(app: AppHandle) -> Result<WorkspaceInfo, String> {
    let ptr = read_pointer_config(&app);
    let root = resolve_workspace_root(&app)?;
    let customers = list_customers_in(&root, "")?;
    let total_files: usize = customers.iter().map(|c| c.file_count).sum();
    let total_bytes: u64 = customers.iter().map(|c| c.total_bytes).sum();
    Ok(WorkspaceInfo {
        workspace_path: root.to_string_lossy().to_string(),
        customers_dir: root.join(CUSTOMERS_DIR_NAME).to_string_lossy().to_string(),
        total_customers: customers.len(),
        total_files,
        total_bytes,
        setup_completed: ptr.setup_completed,
    })
}

#[tauri::command]
pub fn set_shop_workspace(app: AppHandle, path: String) -> Result<WorkspaceInfo, String> {
    let new_root = strip_extended_prefix(&PathBuf::from(path.trim()));
    if new_root.as_os_str().is_empty() {
        return Err("Workspace path cannot be empty".to_string());
    }
    init_workspace_dirs(&new_root)?;
    let prev = read_pointer_config(&app);
    let pointer = pointer_file_path(&app)?;
    let cfg = ShopConfig {
        workspace_path: new_root.to_string_lossy().to_string(),
        setup_completed: prev.setup_completed,
        updated_at: Utc::now().to_rfc3339(),
    };
    write_json_atomic(&pointer, &cfg)?;
    let customers = list_customers_in(&new_root, "")?;
    Ok(WorkspaceInfo {
        workspace_path: new_root.to_string_lossy().to_string(),
        customers_dir: new_root.join(CUSTOMERS_DIR_NAME).to_string_lossy().to_string(),
        total_customers: customers.len(),
        total_files: customers.iter().map(|c| c.file_count).sum(),
        total_bytes: customers.iter().map(|c| c.total_bytes).sum(),
        setup_completed: cfg.setup_completed,
    })
}

#[tauri::command]
pub fn complete_shop_onboarding(
    app: AppHandle,
    input: OnboardingInput,
) -> Result<WorkspaceInfo, String> {
    let mut root = resolve_workspace_root(&app)?;
    if let Some(ref custom_path) = input.workspace_path {
        let trimmed = custom_path.trim();
        if !trimmed.is_empty() {
            root = strip_extended_prefix(&PathBuf::from(trimmed));
        }
    }
    init_workspace_dirs(&root)?;

    let ctx_path = root.join(CONTEXT_FILE_NAME);
    let mut ctx: ShopContext = if ctx_path.exists() {
        fs::read_to_string(&ctx_path)
            .ok()
            .and_then(|s| serde_json::from_str::<ShopContext>(&s).ok())
            .unwrap_or_default()
    } else {
        ShopContext::default()
    };

    ctx.shop_name = input.shop_name.trim().to_string();
    ctx.owner_name = input.owner_name.trim().to_string();
    ctx.address = input.address.trim().to_string();
    ctx.phone = input.phone.trim().to_string();
    ctx.payment_numbers.bkash = input.bkash.trim().to_string();
    ctx.payment_numbers.nagad = input.nagad.trim().to_string();
    if !input.opening_hours.trim().is_empty() {
        ctx.opening_hours = input.opening_hours.trim().to_string();
    }
    if !input.weekly_off_day.trim().is_empty() {
        ctx.weekly_off_day = input.weekly_off_day.trim().to_string();
    }
    write_json_atomic(&ctx_path, &ctx)?;

    let cfg = ShopConfig {
        workspace_path: root.to_string_lossy().to_string(),
        setup_completed: true,
        updated_at: Utc::now().to_rfc3339(),
    };
    write_json_atomic(&pointer_file_path(&app)?, &cfg)?;
    write_json_atomic(&root.join(CONFIG_FILE_NAME), &cfg)?;

    let customers = list_customers_in(&root, "")?;
    Ok(WorkspaceInfo {
        workspace_path: root.to_string_lossy().to_string(),
        customers_dir: root.join(CUSTOMERS_DIR_NAME).to_string_lossy().to_string(),
        total_customers: customers.len(),
        total_files: customers.iter().map(|c| c.file_count).sum(),
        total_bytes: customers.iter().map(|c| c.total_bytes).sum(),
        setup_completed: true,
    })
}

#[tauri::command]
pub fn list_customers(
    app: AppHandle,
    query: Option<String>,
) -> Result<Vec<CustomerIndexEntry>, String> {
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
#[allow(clippy::too_many_arguments)]
pub fn update_customer_record(
    app: AppHandle,
    customer_id: String,
    record_id: String,
    new_file_name: Option<String>,
    tags: Option<Vec<String>>,
    pinned: Option<bool>,
    notes: Option<String>,
) -> Result<CustomerRecord, String> {
    let root = resolve_workspace_root(&app)?;
    update_customer_record_in(
        &root,
        &customer_id,
        &record_id,
        new_file_name,
        tags,
        pinned,
        notes,
    )
}

#[tauri::command]
pub fn delete_customer_record(
    app: AppHandle,
    customer_id: String,
    record_id: String,
) -> Result<(), String> {
    let root = resolve_workspace_root(&app)?;
    delete_customer_record_in(&root, &customer_id, &record_id)
}

#[tauri::command]
pub fn move_customer_record(
    app: AppHandle,
    from_customer_id: String,
    to_customer_id: String,
    record_id: String,
) -> Result<CustomerRecord, String> {
    let root = resolve_workspace_root(&app)?;
    move_customer_record_in(&root, &from_customer_id, &to_customer_id, &record_id)
}

#[tauri::command]
pub fn merge_customers(
    app: AppHandle,
    source_id: String,
    target_id: String,
) -> Result<CustomerIndexEntry, String> {
    let root = resolve_workspace_root(&app)?;
    merge_customers_in(&root, &source_id, &target_id)
}

#[tauri::command]
pub fn rescan_shop_workspace(app: AppHandle) -> Result<RescanSummary, String> {
    let root = resolve_workspace_root(&app)?;
    rescan_shop_workspace_in(&root)
}

#[tauri::command]
pub fn search_all_customer_files(
    app: AppHandle,
    query: Option<String>,
) -> Result<Vec<GlobalFileHit>, String> {
    let root = resolve_workspace_root(&app)?;
    search_all_customer_files_in(&root, query.as_deref().unwrap_or(""))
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
    let safe = ensure_safe_child_path(&root, target)
        .or_else(|_| crate::printer_scanner::verify_scan_watch_path(&root, target))?;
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
    let raw =
        fs::read_to_string(&path).map_err(|e| format!("Failed to read shop context: {e}"))?;
    serde_json::from_str::<ShopContext>(&raw)
        .map_err(|e| format!("Invalid shop context JSON: {e}"))
}

#[tauri::command]
pub fn save_shop_context(app: AppHandle, mut context: ShopContext) -> Result<ShopContext, String> {
    let root = resolve_workspace_root(&app)?;
    let path = root.join(CONTEXT_FILE_NAME);
    // Keep plaintext API keys out of shop-context.json; secrets belong in AES-256-GCM shop-vault.enc
    context.api_key = String::new();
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
    fn test_strip_extended_prefix() {
        assert_eq!(
            strip_extended_prefix(Path::new(r"\\?\C:\Users\Shop\bridge.cjs")),
            PathBuf::from(r"C:\Users\Shop\bridge.cjs")
        );
        assert_eq!(
            strip_extended_prefix(Path::new(r"\\?\UNC\srv\share\folder\a.pdf")),
            PathBuf::from(r"\\srv\share\folder\a.pdf")
        );
        assert_eq!(
            strip_extended_prefix(Path::new(r"C:\Normal\Path")),
            PathBuf::from(r"C:\Normal\Path")
        );
    }

    #[test]
    fn sanitizes_windows_folder_names_and_reserved() {
        assert_eq!(
            sanitize_windows_segment("Rahim Uddin: VIP?", "Cust", 40),
            "Rahim_Uddin__VIP"
        );
        assert_eq!(sanitize_windows_segment("CON", "Cust", 40), "_CON");
        assert_eq!(
            sanitize_windows_segment("   ... ", "Customer", 40),
            "Customer"
        );
    }

    #[test]
    fn normalizes_bangladesh_phone_numbers() {
        assert_eq!(normalize_phone("+880 1712-345678"), "01712345678");
        assert_eq!(normalize_phone("০১৭১২৩৪৫৬৭৮"), "01712345678");
        assert_eq!(normalize_phone("01899-001122"), "01899001122");
    }

    #[test]
    fn deduplicates_renames_tags_pins_moves_and_rescans_files() {
        let dir = tempdir().unwrap();
        let root = dir.path().join("Shop");
        init_workspace_dirs(&root).unwrap();

        let c1 = upsert_customer_in(
            &root,
            None,
            "Karim Ahmed".to_string(),
            "+8801711223344".to_string(),
            "VIP".to_string(),
        )
        .unwrap();
        let c2 = upsert_customer_in(
            &root,
            None,
            "Nusrat Jahan".to_string(),
            "01855667788".to_string(),
            String::new(),
        )
        .unwrap();

        let data = b"<html><body>NID Print Sheet</body></html>";
        let r1 = save_customer_record_in(
            &root,
            Some(c1.id.clone()),
            "prints",
            "nid.html",
            data,
            "text/html",
            Some("id-print-studio".to_string()),
            Some("A4".to_string()),
            Some("Front & Back".to_string()),
        )
        .unwrap();
        // Identical SHA-256 must deduplicate
        let r2 = save_customer_record_in(
            &root,
            Some(c1.id.clone()),
            "prints",
            "nid-copy.html",
            data,
            "text/html",
            Some("id-print-studio".to_string()),
            Some("A4".to_string()),
            Some("Duplicate".to_string()),
        )
        .unwrap();
        assert_eq!(r1.id, r2.id);

        // Rename, tag, pin
        let updated = update_customer_record_in(
            &root,
            &c1.id,
            &r1.id,
            Some("karim_nid_final".to_string()),
            Some(vec!["NID".to_string(), "Urgent".to_string()]),
            Some(true),
            Some("Printed 2 copies".to_string()),
        )
        .unwrap();
        assert_eq!(updated.file_name, "karim_nid_final.html");
        assert!(updated.pinned);
        assert_eq!(updated.tags, vec!["NID", "Urgent"]);

        // Global search finds by tag
        let hits = search_all_customer_files_in(&root, "urgent").unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].customer_id, c1.id);

        // Move file from c1 to c2
        let moved = move_customer_record_in(&root, &c1.id, &c2.id, &r1.id).unwrap();
        assert!(Path::new(&moved.full_path).exists());
        assert_eq!(get_customer_detail_in(&root, &c1.id).unwrap().profile.records.len(), 0);
        assert_eq!(get_customer_detail_in(&root, &c2.id).unwrap().profile.records.len(), 1);

        // Drop a manual file directly in c2/Uploads and run self-healing rescan
        let manual_file = root
            .join(CUSTOMERS_DIR_NAME)
            .join(&c2.folder_name)
            .join("Uploads")
            .join("passport_scan.jpg");
        fs::write(&manual_file, b"fakejpg").unwrap();
        let summary = rescan_shop_workspace_in(&root).unwrap();
        assert_eq!(summary.files_added, 1);
        assert_eq!(summary.total_files, 2);

        // Path traversal guard
        let outside = dir.path().join("secret.txt");
        fs::write(&outside, "nope").unwrap();
        assert!(ensure_safe_child_path(&root, &outside).is_err());

        // Delete record removes file on disk
        delete_customer_record_in(&root, &c2.id, &r1.id).unwrap();
        assert!(!Path::new(&moved.full_path).exists());
    }
}
