use crate::shop_fs::{
    ensure_safe_child_path, resolve_workspace_root, strip_extended_prefix,
};
use crate::whatsapp_supervisor::{sync_vault_to_running_bridge, BridgeProcessState};
use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};
use argon2::Argon2;
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use chrono::Utc;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, State};
use zeroize::{Zeroize, Zeroizing};

const VAULT_FILE_NAME: &str = "shop-vault.enc";
const DEVICE_KEY_FILE_NAME: &str = ".twi-device-key";
const FILE_MAGIC: &[u8; 4] = b"TWI1";
const NONCE_LEN: usize = 12;
const SALT_LEN: usize = 16;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct VaultEnvelope {
    version: u32,
    kdf: String,
    cipher: String,
    pin_protected: bool,
    salt_b64: String,
    nonce_b64: String,
    ciphertext_b64: String,
    updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Zeroize)]
#[serde(rename_all = "camelCase", default)]
pub struct VaultSecrets {
    pub gemini_api_key: String,
    pub openai_api_key: String,
    pub anthropic_api_key: String,
    pub openrouter_api_key: String,
    pub ollama_url: String,
    pub meta_phone_number_id: String,
    pub meta_waba_id: String,
    pub meta_access_token: String,
    pub meta_webhook_verify_token: String,
    pub meta_api_version: String,
    pub webhook_url: String,
    pub webhook_secret: String,
    pub custom_gateway_url: String,
    pub custom_gateway_auth_header: String,
    pub custom_gateway_token: String,
    pub courier_api_key: String,
}

impl Default for VaultSecrets {
    fn default() -> Self {
        Self {
            gemini_api_key: String::new(),
            openai_api_key: String::new(),
            anthropic_api_key: String::new(),
            openrouter_api_key: String::new(),
            ollama_url: "http://127.0.0.1:11434".to_string(),
            meta_phone_number_id: String::new(),
            meta_waba_id: String::new(),
            meta_access_token: String::new(),
            meta_webhook_verify_token: String::new(),
            meta_api_version: "v21.0".to_string(),
            webhook_url: String::new(),
            webhook_secret: String::new(),
            custom_gateway_url: String::new(),
            custom_gateway_auth_header: "Authorization".to_string(),
            custom_gateway_token: String::new(),
            courier_api_key: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MaskedField {
    pub is_set: bool,
    pub hint: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultSecretsMasked {
    pub gemini_api_key: MaskedField,
    pub openai_api_key: MaskedField,
    pub anthropic_api_key: MaskedField,
    pub openrouter_api_key: MaskedField,
    pub ollama_url: String,
    pub meta_phone_number_id: String,
    pub meta_waba_id: String,
    pub meta_access_token: MaskedField,
    pub meta_webhook_verify_token: MaskedField,
    pub meta_api_version: String,
    pub webhook_url: String,
    pub webhook_secret: MaskedField,
    pub custom_gateway_url: String,
    pub custom_gateway_auth_header: String,
    pub custom_gateway_token: MaskedField,
    pub courier_api_key: MaskedField,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BridgeHardeningInfo {
    pub timing_safe_auth: bool,
    pub strict_cors: bool,
    pub rate_limited: bool,
    pub hmac_webhooks: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SecurityStatus {
    pub cipher: String,
    pub kdf: String,
    pub vault_exists: bool,
    pub pin_protected: bool,
    pub unlocked: bool,
    pub lockout_remaining_sec: u64,
    pub configured_providers: Vec<String>,
    pub encrypted_files_count: usize,
    pub bridge_hardening: BridgeHardeningInfo,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatMessageInput {
    pub role: String,
    pub content: String,
}

#[derive(Default)]
pub struct VaultInner {
    pub derived_key: Option<Zeroizing<[u8; 32]>>,
    pub cached_secrets: Option<Zeroizing<VaultSecrets>>,
    pub failed_attempts: u32,
    pub lockout_until: Option<Instant>,
}

pub struct VaultState {
    pub inner: Mutex<VaultInner>,
}

impl Default for VaultState {
    fn default() -> Self {
        Self {
            inner: Mutex::new(VaultInner::default()),
        }
    }
}

fn mask_secret(val: &str) -> MaskedField {
    let trimmed = val.trim();
    if trimmed.is_empty() {
        return MaskedField {
            is_set: false,
            hint: String::new(),
        };
    }
    let chars: Vec<char> = trimmed.chars().collect();
    let tail: String = if chars.len() > 4 {
        chars[chars.len() - 4..].iter().collect()
    } else {
        "****".to_string()
    };
    MaskedField {
        is_set: true,
        hint: format!("••••{tail}"),
    }
}

fn derive_vault_key(device_key: &[u8], pin: &[u8], salt: &[u8]) -> Result<Zeroizing<[u8; 32]>, String> {
    let mut ikm = Vec::with_capacity(device_key.len() + 1 + pin.len());
    ikm.extend_from_slice(device_key);
    ikm.push(b':');
    ikm.extend_from_slice(pin);
    let mut key = Zeroizing::new([0u8; 32]);
    Argon2::default()
        .hash_password_into(&ikm, salt, key.as_mut())
        .map_err(|e| format!("Key derivation failed: {e}"))?;
    ikm.zeroize();
    Ok(key)
}

fn encrypt_bytes_with_key(key: &[u8; 32], plaintext: &[u8]) -> Result<([u8; NONCE_LEN], Vec<u8>), String> {
    let cipher = Aes256Gcm::new_from_slice(key)
        .map_err(|e| format!("Cipher init failed: {e}"))?;
    let mut nonce_bytes = [0u8; NONCE_LEN];
    rand::thread_rng().fill_bytes(&mut nonce_bytes);
    let nonce = Nonce::from_slice(&nonce_bytes);
    let ct = cipher
        .encrypt(nonce, plaintext)
        .map_err(|e| format!("Encryption failed: {e}"))?;
    Ok((nonce_bytes, ct))
}

fn decrypt_bytes_with_key(key: &[u8; 32], nonce_bytes: &[u8], ciphertext: &[u8]) -> Result<Vec<u8>, String> {
    if nonce_bytes.len() != NONCE_LEN {
        return Err("Invalid nonce length".to_string());
    }
    let cipher = Aes256Gcm::new_from_slice(key)
        .map_err(|e| format!("Cipher init failed: {e}"))?;
    let nonce = Nonce::from_slice(nonce_bytes);
    cipher
        .decrypt(nonce, ciphertext)
        .map_err(|_| "Decryption failed — wrong PIN or corrupted encrypted data".to_string())
}

fn seal_vault_envelope(
    device_key: &[u8],
    pin: Option<&str>,
    secrets: &VaultSecrets,
) -> Result<(VaultEnvelope, Zeroizing<[u8; 32]>), String> {
    let mut salt = [0u8; SALT_LEN];
    rand::thread_rng().fill_bytes(&mut salt);
    let pin_bytes = pin.map(str::as_bytes).unwrap_or(&[]);
    let key = derive_vault_key(device_key, pin_bytes, &salt)?;
    let plaintext = Zeroizing::new(
        serde_json::to_vec(secrets).map_err(|e| format!("Failed to serialize vault: {e}"))?,
    );
    let (nonce, ciphertext) = encrypt_bytes_with_key(&key, &plaintext)?;
    let env = VaultEnvelope {
        version: 1,
        kdf: "argon2id".to_string(),
        cipher: "AES-256-GCM".to_string(),
        pin_protected: pin.is_some_and(|p| !p.is_empty()),
        salt_b64: BASE64.encode(salt),
        nonce_b64: BASE64.encode(nonce),
        ciphertext_b64: BASE64.encode(ciphertext),
        updated_at: Utc::now().to_rfc3339(),
    };
    Ok((env, key))
}

fn open_vault_envelope(
    device_key: &[u8],
    pin: &str,
    env: &VaultEnvelope,
) -> Result<(VaultSecrets, Zeroizing<[u8; 32]>), String> {
    let salt = BASE64
        .decode(&env.salt_b64)
        .map_err(|_| "Invalid vault salt".to_string())?;
    let nonce = BASE64
        .decode(&env.nonce_b64)
        .map_err(|_| "Invalid vault nonce".to_string())?;
    let ciphertext = BASE64
        .decode(&env.ciphertext_b64)
        .map_err(|_| "Invalid vault ciphertext".to_string())?;
    let pin_bytes = if env.pin_protected { pin.as_bytes() } else { &[] };
    let key = derive_vault_key(device_key, pin_bytes, &salt)?;
    let plaintext = Zeroizing::new(decrypt_bytes_with_key(&key, &nonce, &ciphertext)?);
    let secrets: VaultSecrets = serde_json::from_slice(&plaintext)
        .map_err(|_| "Corrupted vault payload".to_string())?;
    Ok((secrets, key))
}

fn read_valid_device_key(key_path: &Path) -> Result<Zeroizing<Vec<u8>>, String> {
    let raw = fs::read_to_string(key_path)
        .map_err(|e| format!("Failed to read device key: {e}"))?;
    let bytes = BASE64
        .decode(raw.trim())
        .map_err(|_| "Invalid device key format".to_string())?;
    if bytes.len() == 32 {
        return Ok(Zeroizing::new(bytes));
    }
    Err("Invalid device key length".to_string())
}

fn get_or_create_device_key_in(dir: &Path) -> Result<Zeroizing<Vec<u8>>, String> {
    fs::create_dir_all(dir).map_err(|e| format!("Failed to create local data dir: {e}"))?;
    let key_path = dir.join(DEVICE_KEY_FILE_NAME);
    if key_path.exists() {
        if let Ok(existing) = read_valid_device_key(&key_path) {
            return Ok(existing);
        }
    }

    let mut fresh = vec![0u8; 32];
    rand::thread_rng().fill_bytes(&mut fresh);
    let encoded = BASE64.encode(&fresh);

    match OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&key_path)
    {
        Ok(mut f) => {
            f.write_all(encoded.as_bytes())
                .map_err(|e| format!("Failed to save device key: {e}"))?;
            let _ = f.sync_all();
            Ok(Zeroizing::new(fresh))
        }
        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {
            if let Ok(existing) = read_valid_device_key(&key_path) {
                return Ok(existing);
            }
            // Existing key file was corrupted/truncated; replace atomically
            let tmp = dir.join(format!(
                "{DEVICE_KEY_FILE_NAME}.tmp.{}",
                Utc::now().timestamp_nanos_opt().unwrap_or(0)
            ));
            fs::write(&tmp, encoded.as_bytes())
                .map_err(|err| format!("Failed to write replacement device key: {err}"))?;
            fs::rename(&tmp, &key_path)
                .map_err(|err| format!("Failed to finalize device key: {err}"))?;
            Ok(Zeroizing::new(fresh))
        }
        Err(e) => Err(format!("Failed to create device key: {e}")),
    }
}

fn get_or_create_device_key(app: &AppHandle) -> Result<Zeroizing<Vec<u8>>, String> {
    let dir = strip_extended_prefix(
        &app.path()
            .app_local_data_dir()
            .map_err(|e| format!("Failed to locate local data dir: {e}"))?,
    );
    get_or_create_device_key_in(&dir)
}

fn backup_vault_file(vp: &Path) {
    if vp.exists() {
        let bak = vp.with_extension("enc.bak");
        let _ = fs::copy(vp, bak);
    }
}

fn recover_or_open_device_vault(
    vp: &Path,
    device_key: &[u8],
) -> Result<(VaultSecrets, Zeroizing<[u8; 32]>, bool), String> {
    if let Some(env) = read_envelope(vp) {
        if env.pin_protected {
            return Err("VAULT_LOCKED: Unlock your encrypted vault with your Master PIN first.".to_string());
        }
        match open_vault_envelope(device_key, "", &env) {
            Ok((sec, key)) => Ok((sec, key, false)),
            Err(_) => {
                // Non-PIN vault could not be decrypted (e.g. mismatched key from earlier race).
                // Back up the unreadable envelope and auto-heal with a fresh device-encrypted vault.
                backup_vault_file(vp);
                let def = VaultSecrets::default();
                let (fresh_env, fresh_key) = seal_vault_envelope(device_key, None, &def)?;
                write_envelope_atomic(vp, &fresh_env)?;
                Ok((def, fresh_key, false))
            }
        }
    } else {
        let def = VaultSecrets::default();
        let (env, key) = seal_vault_envelope(device_key, None, &def)?;
        write_envelope_atomic(vp, &env)?;
        Ok((def, key, false))
    }
}

fn vault_path(app: &AppHandle) -> Result<PathBuf, String> {
    let root = resolve_workspace_root(app)?;
    Ok(root.join(VAULT_FILE_NAME))
}

fn read_envelope(path: &Path) -> Option<VaultEnvelope> {
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str::<VaultEnvelope>(&s).ok())
}

fn write_envelope_atomic(path: &Path, env: &VaultEnvelope) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create vault dir: {e}"))?;
    }
    let json = serde_json::to_string_pretty(env)
        .map_err(|e| format!("Failed to serialize vault envelope: {e}"))?;
    let tmp = path.with_extension(format!(
        "enc.tmp.{}",
        Utc::now().timestamp_nanos_opt().unwrap_or(0)
    ));
    fs::write(&tmp, json).map_err(|e| format!("Failed to write vault temp file: {e}"))?;
    fs::rename(&tmp, path).map_err(|e| format!("Failed to finalize vault write: {e}"))?;
    Ok(())
}

fn count_encrypted_files(root: &Path) -> usize {
    let customers_dir = root.join("Customers");
    let mut count = 0usize;
    let Ok(entries) = fs::read_dir(customers_dir) else {
        return 0;
    };
    for cust in entries.flatten() {
        let p = cust.path();
        if !p.is_dir() {
            continue;
        }
        for sub in ["Prints", "WhatsApp", "Exports", "Uploads"] {
            let Ok(files) = fs::read_dir(p.join(sub)) else {
                continue;
            };
            for f in files.flatten() {
                if f.path()
                    .extension()
                    .and_then(|e| e.to_str())
                    .is_some_and(|e| e.eq_ignore_ascii_case("twienc"))
                {
                    count += 1;
                }
            }
        }
    }
    count
}

fn list_configured_providers(s: &VaultSecrets) -> Vec<String> {
    let mut out = Vec::new();
    if !s.gemini_api_key.trim().is_empty() {
        out.push("gemini".to_string());
    }
    if !s.openai_api_key.trim().is_empty() {
        out.push("openai".to_string());
    }
    if !s.anthropic_api_key.trim().is_empty() {
        out.push("anthropic".to_string());
    }
    if !s.openrouter_api_key.trim().is_empty() {
        out.push("openrouter".to_string());
    }
    if !s.meta_phone_number_id.trim().is_empty() && !s.meta_access_token.trim().is_empty() {
        out.push("meta_cloud".to_string());
    }
    if !s.webhook_url.trim().is_empty() {
        out.push("webhook".to_string());
    }
    if !s.custom_gateway_url.trim().is_empty() {
        out.push("custom_gateway".to_string());
    }
    if !s.courier_api_key.trim().is_empty() {
        out.push("courier".to_string());
    }
    out
}

fn secrets_to_bridge_json(s: &VaultSecrets) -> Value {
    json!({
        "geminiApiKey": s.gemini_api_key,
        "openaiApiKey": s.openai_api_key,
        "anthropicApiKey": s.anthropic_api_key,
        "openrouterApiKey": s.openrouter_api_key,
        "ollamaUrl": s.ollama_url,
        "metaPhoneNumberId": s.meta_phone_number_id,
        "metaWabaId": s.meta_waba_id,
        "metaAccessToken": s.meta_access_token,
        "metaWebhookVerifyToken": s.meta_webhook_verify_token,
        "metaApiVersion": if s.meta_api_version.trim().is_empty() { "v21.0" } else { s.meta_api_version.trim() },
        "webhookUrl": s.webhook_url,
        "webhookSecret": s.webhook_secret,
        "customGatewayUrl": s.custom_gateway_url,
        "customGatewayAuthHeader": s.custom_gateway_auth_header,
        "customGatewayToken": s.custom_gateway_token,
    })
}

fn ensure_unlocked_secrets(
    app: &AppHandle,
    vault_state: &VaultState,
) -> Result<(VaultSecrets, Zeroizing<[u8; 32]>, bool), String> {
    let vp = vault_path(app)?;
    let mut guard = vault_state
        .inner
        .lock()
        .map_err(|_| "Vault lock poisoned".to_string())?;

    if let (Some(ref key), Some(ref sec)) = (&guard.derived_key, &guard.cached_secrets) {
        let pin_protected = read_envelope(&vp).is_some_and(|e| e.pin_protected);
        return Ok(((**sec).clone(), Zeroizing::new(**key), pin_protected));
    }

    let device_key = get_or_create_device_key(app)?;
    let (sec, key, pin_protected) = recover_or_open_device_vault(&vp, &device_key)?;
    guard.derived_key = Some(Zeroizing::new(*key));
    guard.cached_secrets = Some(Zeroizing::new(sec.clone()));
    Ok((sec, key, pin_protected))
}

pub fn get_bridge_secrets_payload(app: &AppHandle, vault_state: &VaultState) -> Option<Value> {
    let (secrets, _, _) = ensure_unlocked_secrets(app, vault_state).ok()?;
    Some(secrets_to_bridge_json(&secrets))
}

fn encrypt_file_bytes_payload(key: &[u8; 32], raw: &[u8]) -> Result<Vec<u8>, String> {
    let (nonce, ct) = encrypt_bytes_with_key(key, raw)?;
    let mut out = Vec::with_capacity(FILE_MAGIC.len() + NONCE_LEN + ct.len());
    out.extend_from_slice(FILE_MAGIC);
    out.extend_from_slice(&nonce);
    out.extend_from_slice(&ct);
    Ok(out)
}

fn decrypt_file_bytes_payload(key: &[u8; 32], encrypted: &[u8]) -> Result<Vec<u8>, String> {
    if encrypted.len() < FILE_MAGIC.len() + NONCE_LEN + 16 || &encrypted[..4] != FILE_MAGIC {
        return Err("Not a valid TWI AES-256-GCM encrypted file (.twienc)".to_string());
    }
    let nonce = &encrypted[4..4 + NONCE_LEN];
    let ct = &encrypted[4 + NONCE_LEN..];
    decrypt_bytes_with_key(key, nonce, ct)
}

fn update_customer_profile_record_path(root: &Path, old_path: &Path, new_path: &Path, new_size: usize) {
    let customers_dir = root.join("Customers");
    let Ok(entries) = fs::read_dir(customers_dir) else {
        return;
    };
    let old_lower = strip_extended_prefix(old_path).to_string_lossy().to_lowercase();
    let new_clean = strip_extended_prefix(new_path);
    let new_name = new_clean
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    for entry in entries.flatten() {
        let profile_path = entry.path().join("profile.json");
        if !profile_path.exists() {
            continue;
        }
        let Ok(raw) = fs::read_to_string(&profile_path) else {
            continue;
        };
        let Ok(mut val) = serde_json::from_str::<Value>(&raw) else {
            continue;
        };
        let mut changed = false;
        if let Some(records) = val.get_mut("records").and_then(Value::as_array_mut) {
            for rec in records.iter_mut() {
                let fp = rec
                    .get("fullPath")
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .to_lowercase();
                if fp == old_lower {
                    let rel_prefix = rec
                        .get("relativePath")
                        .and_then(Value::as_str)
                        .and_then(|s| s.split(&['/', '\\'][..]).next())
                        .unwrap_or("Uploads")
                        .to_string();
                    rec["fullPath"] = json!(new_clean.to_string_lossy().to_string());
                    rec["fileName"] = json!(new_name);
                    rec["relativePath"] = json!(format!("{rel_prefix}/{new_name}"));
                    rec["sizeBytes"] = json!(new_size);
                    changed = true;
                }
            }
        }
        if changed {
            if let Ok(serialized) = serde_json::to_string_pretty(&val) {
                let _ = fs::write(&profile_path, serialized);
            }
            break;
        }
    }
}

#[tauri::command]
pub fn get_security_status(
    app: AppHandle,
    vault_state: State<VaultState>,
) -> Result<SecurityStatus, String> {
    let root = resolve_workspace_root(&app)?;
    let vp = root.join(VAULT_FILE_NAME);
    let env_opt = read_envelope(&vp);
    let pin_protected = env_opt.as_ref().is_some_and(|e| e.pin_protected);

    if !pin_protected && env_opt.is_some() {
        let _ = ensure_unlocked_secrets(&app, &vault_state);
    }

    let guard = vault_state
        .inner
        .lock()
        .map_err(|_| "Vault lock poisoned".to_string())?;
    let lockout_remaining_sec = guard
        .lockout_until
        .and_then(|t| t.checked_duration_since(Instant::now()))
        .map(|d| d.as_secs() + 1)
        .unwrap_or(0);
    let unlocked = !pin_protected || (guard.derived_key.is_some() && guard.cached_secrets.is_some());
    let configured_providers = guard
        .cached_secrets
        .as_ref()
        .map(|s| list_configured_providers(s))
        .unwrap_or_default();

    Ok(SecurityStatus {
        cipher: "AES-256-GCM".to_string(),
        kdf: "Argon2id".to_string(),
        vault_exists: env_opt.is_some(),
        pin_protected,
        unlocked,
        lockout_remaining_sec,
        configured_providers,
        encrypted_files_count: count_encrypted_files(&root),
        bridge_hardening: BridgeHardeningInfo {
            timing_safe_auth: true,
            strict_cors: true,
            rate_limited: true,
            hmac_webhooks: true,
        },
    })
}

#[tauri::command]
pub fn get_vault_secrets_masked(
    app: AppHandle,
    vault_state: State<VaultState>,
) -> Result<VaultSecretsMasked, String> {
    let (s, _, _) = ensure_unlocked_secrets(&app, &vault_state)?;
    Ok(VaultSecretsMasked {
        gemini_api_key: mask_secret(&s.gemini_api_key),
        openai_api_key: mask_secret(&s.openai_api_key),
        anthropic_api_key: mask_secret(&s.anthropic_api_key),
        openrouter_api_key: mask_secret(&s.openrouter_api_key),
        ollama_url: s.ollama_url,
        meta_phone_number_id: s.meta_phone_number_id,
        meta_waba_id: s.meta_waba_id,
        meta_access_token: mask_secret(&s.meta_access_token),
        meta_webhook_verify_token: mask_secret(&s.meta_webhook_verify_token),
        meta_api_version: if s.meta_api_version.trim().is_empty() {
            "v21.0".to_string()
        } else {
            s.meta_api_version
        },
        webhook_url: s.webhook_url,
        webhook_secret: mask_secret(&s.webhook_secret),
        custom_gateway_url: s.custom_gateway_url,
        custom_gateway_auth_header: s.custom_gateway_auth_header,
        custom_gateway_token: mask_secret(&s.custom_gateway_token),
        courier_api_key: mask_secret(&s.courier_api_key),
    })
}

#[tauri::command]
pub fn get_vault_secrets_for_edit(
    app: AppHandle,
    vault_state: State<VaultState>,
) -> Result<VaultSecrets, String> {
    let (s, _, _) = ensure_unlocked_secrets(&app, &vault_state)?;
    Ok(s)
}

#[tauri::command]
pub fn save_vault_secrets(
    app: AppHandle,
    vault_state: State<VaultState>,
    bridge_state: State<BridgeProcessState>,
    secrets: VaultSecrets,
) -> Result<SecurityStatus, String> {
    let vp = vault_path(&app)?;
    let env_prev = read_envelope(&vp);
    let was_pin_protected = env_prev.as_ref().is_some_and(|e| e.pin_protected);

    let (env, active_key) = match ensure_unlocked_secrets(&app, &vault_state) {
        Ok((_, existing_key, _)) => {
            let plaintext = Zeroizing::new(
                serde_json::to_vec(&secrets).map_err(|e| format!("Failed to serialize vault: {e}"))?,
            );
            if let Some(prev) = env_prev {
                // Re-encrypt using the existing Argon2id-derived key and salt with a fresh random 96-bit nonce
                let (nonce, ciphertext) = encrypt_bytes_with_key(&existing_key, &plaintext)?;
                let updated_env = VaultEnvelope {
                    version: 1,
                    kdf: "argon2id".to_string(),
                    cipher: "AES-256-GCM".to_string(),
                    pin_protected: prev.pin_protected,
                    salt_b64: prev.salt_b64,
                    nonce_b64: BASE64.encode(nonce),
                    ciphertext_b64: BASE64.encode(ciphertext),
                    updated_at: Utc::now().to_rfc3339(),
                };
                (updated_env, existing_key)
            } else {
                let device_key = get_or_create_device_key(&app)?;
                seal_vault_envelope(&device_key, None, &secrets)?
            }
        }
        Err(err) => {
            if was_pin_protected {
                return Err(err);
            }
            // Non-PIN vault failed to open; back it up and seal fresh with the user's new secrets
            backup_vault_file(&vp);
            let device_key = get_or_create_device_key(&app)?;
            seal_vault_envelope(&device_key, None, &secrets)?
        }
    };

    write_envelope_atomic(&vp, &env)?;

    let bridge_json = secrets_to_bridge_json(&secrets);
    {
        let mut guard = vault_state
            .inner
            .lock()
            .map_err(|_| "Vault lock poisoned".to_string())?;
        guard.derived_key = Some(active_key);
        guard.cached_secrets = Some(Zeroizing::new(secrets));
    }

    sync_vault_to_running_bridge(&bridge_state, bridge_json);
    get_security_status(app, vault_state)
}

#[tauri::command]
pub fn set_vault_pin(
    app: AppHandle,
    vault_state: State<VaultState>,
    new_pin: String,
    current_pin: Option<String>,
) -> Result<SecurityStatus, String> {
    let trimmed = new_pin.trim();
    if trimmed.len() < 4 {
        return Err("Master PIN must be at least 4 characters.".to_string());
    }
    let vp = vault_path(&app)?;
    let device_key = get_or_create_device_key(&app)?;
    let secrets = if let Some(env) = read_envelope(&vp) {
        if env.pin_protected {
            let cur = current_pin.unwrap_or_default();
            let (s, _) = open_vault_envelope(&device_key, cur.trim(), &env)?;
            s
        } else {
            match open_vault_envelope(&device_key, "", &env) {
                Ok((s, _)) => s,
                Err(_) => {
                    backup_vault_file(&vp);
                    VaultSecrets::default()
                }
            }
        }
    } else {
        VaultSecrets::default()
    };

    let (new_env, new_key) = seal_vault_envelope(&device_key, Some(trimmed), &secrets)?;
    write_envelope_atomic(&vp, &new_env)?;
    {
        let mut guard = vault_state
            .inner
            .lock()
            .map_err(|_| "Vault lock poisoned".to_string())?;
        guard.derived_key = Some(new_key);
        guard.cached_secrets = Some(Zeroizing::new(secrets));
        guard.failed_attempts = 0;
        guard.lockout_until = None;
    }
    get_security_status(app, vault_state)
}

#[tauri::command]
pub fn reset_vault(
    app: AppHandle,
    vault_state: State<VaultState>,
    bridge_state: State<BridgeProcessState>,
) -> Result<SecurityStatus, String> {
    let vp = vault_path(&app)?;
    backup_vault_file(&vp);
    let device_key = get_or_create_device_key(&app)?;
    let fresh = VaultSecrets::default();
    let (fresh_env, fresh_key) = seal_vault_envelope(&device_key, None, &fresh)?;
    write_envelope_atomic(&vp, &fresh_env)?;
    let bridge_json = secrets_to_bridge_json(&fresh);
    {
        let mut guard = vault_state
            .inner
            .lock()
            .map_err(|_| "Vault lock poisoned".to_string())?;
        guard.derived_key = Some(fresh_key);
        guard.cached_secrets = Some(Zeroizing::new(fresh));
        guard.failed_attempts = 0;
        guard.lockout_until = None;
    }
    sync_vault_to_running_bridge(&bridge_state, bridge_json);
    get_security_status(app, vault_state)
}

#[tauri::command]
pub fn unlock_vault(
    app: AppHandle,
    vault_state: State<VaultState>,
    bridge_state: State<BridgeProcessState>,
    pin: String,
) -> Result<SecurityStatus, String> {
    {
        let guard = vault_state
            .inner
            .lock()
            .map_err(|_| "Vault lock poisoned".to_string())?;
        if let Some(until) = guard.lockout_until {
            if let Some(rem) = until.checked_duration_since(Instant::now()) {
                return Err(format!(
                    "Too many wrong attempts. Try again in {} seconds.",
                    rem.as_secs() + 1
                ));
            }
        }
    }

    let vp = vault_path(&app)?;
    let env = read_envelope(&vp).ok_or_else(|| "Vault not initialized yet".to_string())?;
    let device_key = get_or_create_device_key(&app)?;
    match open_vault_envelope(&device_key, pin.trim(), &env) {
        Ok((secrets, key)) => {
            let bridge_json = secrets_to_bridge_json(&secrets);
            {
                let mut guard = vault_state
                    .inner
                    .lock()
                    .map_err(|_| "Vault lock poisoned".to_string())?;
                guard.derived_key = Some(key);
                guard.cached_secrets = Some(Zeroizing::new(secrets));
                guard.failed_attempts = 0;
                guard.lockout_until = None;
            }
            sync_vault_to_running_bridge(&bridge_state, bridge_json);
            get_security_status(app, vault_state)
        }
        Err(_) => {
            let mut guard = vault_state
                .inner
                .lock()
                .map_err(|_| "Vault lock poisoned".to_string())?;
            guard.failed_attempts = guard.failed_attempts.saturating_add(1);
            if guard.failed_attempts >= 5 {
                let shift = (guard.failed_attempts - 5).min(2);
                let cooldown = 30u64 << shift;
                guard.lockout_until = Some(Instant::now() + Duration::from_secs(cooldown));
                return Err(format!(
                    "Incorrect Master PIN. Vault locked for {cooldown} seconds to block brute-force attacks."
                ));
            }
            Err(format!(
                "Incorrect Master PIN ({} attempt(s) left before cooldown).",
                5 - guard.failed_attempts
            ))
        }
    }
}

#[tauri::command]
pub fn lock_vault(
    app: AppHandle,
    vault_state: State<VaultState>,
) -> Result<SecurityStatus, String> {
    {
        let mut guard = vault_state
            .inner
            .lock()
            .map_err(|_| "Vault lock poisoned".to_string())?;
        guard.derived_key = None;
        guard.cached_secrets = None;
    }
    get_security_status(app, vault_state)
}

#[tauri::command]
pub fn remove_vault_pin(
    app: AppHandle,
    vault_state: State<VaultState>,
    current_pin: String,
) -> Result<SecurityStatus, String> {
    let vp = vault_path(&app)?;
    let env = read_envelope(&vp).ok_or_else(|| "Vault not found".to_string())?;
    let device_key = get_or_create_device_key(&app)?;
    let (secrets, _) = open_vault_envelope(&device_key, current_pin.trim(), &env)?;
    let (new_env, new_key) = seal_vault_envelope(&device_key, None, &secrets)?;
    write_envelope_atomic(&vp, &new_env)?;
    {
        let mut guard = vault_state
            .inner
            .lock()
            .map_err(|_| "Vault lock poisoned".to_string())?;
        guard.derived_key = Some(new_key);
        guard.cached_secrets = Some(Zeroizing::new(secrets));
        guard.failed_attempts = 0;
        guard.lockout_until = None;
    }
    get_security_status(app, vault_state)
}

#[tauri::command]
pub fn encrypt_customer_file(
    app: AppHandle,
    vault_state: State<VaultState>,
    full_path: String,
) -> Result<String, String> {
    let root = resolve_workspace_root(&app)?;
    let safe = ensure_safe_child_path(&root, Path::new(&full_path))?;
    if !safe.is_file() {
        return Err("Target path is not a file".to_string());
    }
    if safe
        .extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| e.eq_ignore_ascii_case("twienc"))
    {
        return Ok(strip_extended_prefix(&safe).to_string_lossy().to_string());
    }
    let (_, key, _) = ensure_unlocked_secrets(&app, &vault_state)?;
    let raw = fs::read(&safe).map_err(|e| format!("Failed to read file: {e}"))?;
    let enc = encrypt_file_bytes_payload(&key, &raw)?;
    let mut new_name = safe
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "file".to_string());
    new_name.push_str(".twienc");
    let dest = safe.with_file_name(new_name);
    fs::write(&dest, &enc).map_err(|e| format!("Failed to write encrypted file: {e}"))?;
    let _ = fs::remove_file(&safe);
    update_customer_profile_record_path(&root, &safe, &dest, enc.len());
    Ok(strip_extended_prefix(&dest).to_string_lossy().to_string())
}

#[tauri::command]
pub fn decrypt_customer_file_base64(
    app: AppHandle,
    vault_state: State<VaultState>,
    full_path: String,
) -> Result<String, String> {
    let root = resolve_workspace_root(&app)?;
    let safe = ensure_safe_child_path(&root, Path::new(&full_path))?;
    let (_, key, _) = ensure_unlocked_secrets(&app, &vault_state)?;
    let encrypted = fs::read(&safe).map_err(|e| format!("Failed to read encrypted file: {e}"))?;
    let plain = decrypt_file_bytes_payload(&key, &encrypted)?;
    Ok(BASE64.encode(plain))
}

#[tauri::command]
pub fn decrypt_customer_file_to_disk(
    app: AppHandle,
    vault_state: State<VaultState>,
    full_path: String,
) -> Result<String, String> {
    let root = resolve_workspace_root(&app)?;
    let safe = ensure_safe_child_path(&root, Path::new(&full_path))?;
    let fname = safe
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    if !fname.to_ascii_lowercase().ends_with(".twienc") {
        return Ok(strip_extended_prefix(&safe).to_string_lossy().to_string());
    }
    let (_, key, _) = ensure_unlocked_secrets(&app, &vault_state)?;
    let encrypted = fs::read(&safe).map_err(|e| format!("Failed to read encrypted file: {e}"))?;
    let plain = decrypt_file_bytes_payload(&key, &encrypted)?;
    let orig_name = &fname[..fname.len() - ".twienc".len()];
    let dest = safe.with_file_name(orig_name);
    fs::write(&dest, &plain).map_err(|e| format!("Failed to restore decrypted file: {e}"))?;
    let _ = fs::remove_file(&safe);
    update_customer_profile_record_path(&root, &safe, &dest, plain.len());
    Ok(strip_extended_prefix(&dest).to_string_lossy().to_string())
}

#[tauri::command]
pub fn ai_copilot_chat(
    app: AppHandle,
    vault_state: State<VaultState>,
    provider: String,
    model: Option<String>,
    system_prompt: String,
    messages: Vec<ChatMessageInput>,
) -> Result<Value, String> {
    let (secrets, _, _) = ensure_unlocked_secrets(&app, &vault_state)?;
    let prov = provider.trim().to_ascii_lowercase();

    match prov.as_str() {
        "gemini" => {
            if secrets.gemini_api_key.trim().is_empty() {
                return Err("Gemini API key is not configured in Security Vault.".to_string());
            }
            let m = model
                .filter(|x| !x.trim().is_empty())
                .unwrap_or_else(|| "gemini-2.0-flash".to_string());
            let url = format!(
                "https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent?key={}",
                secrets.gemini_api_key.trim()
            );
            let contents: Vec<Value> = messages
                .iter()
                .map(|msg| {
                    json!({
                        "role": if msg.role == "assistant" { "model" } else { "user" },
                        "parts": [{ "text": msg.content }]
                    })
                })
                .collect();
            let resp = ureq::post(&url)
                .timeout(Duration::from_secs(30))
                .send_json(json!({
                    "systemInstruction": { "parts": [{ "text": system_prompt }] },
                    "contents": contents,
                    "generationConfig": { "temperature": 0.3, "maxOutputTokens": 700 }
                }))
                .map_err(|e| format!("Gemini request failed: {e}"))?;
            let data: Value = resp
                .into_json()
                .map_err(|e| format!("Invalid Gemini JSON: {e}"))?;
            let text = data["candidates"][0]["content"]["parts"][0]["text"]
                .as_str()
                .unwrap_or("")
                .trim()
                .to_string();
            if text.is_empty() {
                return Err("Gemini returned an empty response.".to_string());
            }
            Ok(json!({ "ok": true, "provider": "gemini", "model": m, "reply": text }))
        }
        "openai" | "openrouter" => {
            let (api_key, endpoint, default_model) = if prov == "openrouter" {
                (
                    secrets.openrouter_api_key.trim(),
                    "https://openrouter.ai/api/v1/chat/completions",
                    "openai/gpt-4o-mini",
                )
            } else {
                (
                    secrets.openai_api_key.trim(),
                    "https://api.openai.com/v1/chat/completions",
                    "gpt-4o-mini",
                )
            };
            if api_key.is_empty() {
                return Err(format!("{prov} API key is not configured in Security Vault."));
            }
            let m = model
                .filter(|x| !x.trim().is_empty())
                .unwrap_or_else(|| default_model.to_string());
            let mut msgs = vec![json!({ "role": "system", "content": system_prompt })];
            for msg in &messages {
                msgs.push(json!({ "role": msg.role, "content": msg.content }));
            }
            let resp = ureq::post(endpoint)
                .set("Authorization", &format!("Bearer {api_key}"))
                .timeout(Duration::from_secs(30))
                .send_json(json!({
                    "model": m,
                    "temperature": 0.3,
                    "max_tokens": 700,
                    "messages": msgs
                }))
                .map_err(|e| format!("{prov} request failed: {e}"))?;
            let data: Value = resp
                .into_json()
                .map_err(|e| format!("Invalid {prov} JSON: {e}"))?;
            let text = data["choices"][0]["message"]["content"]
                .as_str()
                .unwrap_or("")
                .trim()
                .to_string();
            if text.is_empty() {
                return Err(format!("{prov} returned an empty response."));
            }
            Ok(json!({ "ok": true, "provider": prov, "model": m, "reply": text }))
        }
        "anthropic" => {
            if secrets.anthropic_api_key.trim().is_empty() {
                return Err("Anthropic API key is not configured in Security Vault.".to_string());
            }
            let m = model
                .filter(|x| !x.trim().is_empty())
                .unwrap_or_else(|| "claude-3-5-haiku-latest".to_string());
            let msgs: Vec<Value> = messages
                .iter()
                .map(|msg| {
                    json!({
                        "role": if msg.role == "assistant" { "assistant" } else { "user" },
                        "content": msg.content
                    })
                })
                .collect();
            let resp = ureq::post("https://api.anthropic.com/v1/messages")
                .set("x-api-key", secrets.anthropic_api_key.trim())
                .set("anthropic-version", "2023-06-01")
                .timeout(Duration::from_secs(30))
                .send_json(json!({
                    "model": m,
                    "max_tokens": 700,
                    "system": system_prompt,
                    "messages": msgs
                }))
                .map_err(|e| format!("Anthropic request failed: {e}"))?;
            let data: Value = resp
                .into_json()
                .map_err(|e| format!("Invalid Anthropic JSON: {e}"))?;
            let text = data["content"][0]["text"]
                .as_str()
                .unwrap_or("")
                .trim()
                .to_string();
            if text.is_empty() {
                return Err("Anthropic returned an empty response.".to_string());
            }
            Ok(json!({ "ok": true, "provider": "anthropic", "model": m, "reply": text }))
        }
        "ollama" => {
            let base = if secrets.ollama_url.trim().is_empty() {
                "http://127.0.0.1:11434"
            } else {
                secrets.ollama_url.trim().trim_end_matches('/')
            };
            let m = model
                .filter(|x| !x.trim().is_empty())
                .unwrap_or_else(|| "llama3.2".to_string());
            let mut msgs = vec![json!({ "role": "system", "content": system_prompt })];
            for msg in &messages {
                msgs.push(json!({ "role": msg.role, "content": msg.content }));
            }
            let resp = ureq::post(&format!("{base}/api/chat"))
                .timeout(Duration::from_secs(45))
                .send_json(json!({ "model": m, "stream": false, "messages": msgs }))
                .map_err(|e| format!("Ollama request failed: {e}"))?;
            let data: Value = resp
                .into_json()
                .map_err(|e| format!("Invalid Ollama JSON: {e}"))?;
            let text = data["message"]["content"]
                .as_str()
                .unwrap_or("")
                .trim()
                .to_string();
            if text.is_empty() {
                return Err("Ollama returned an empty response.".to_string());
            }
            Ok(json!({ "ok": true, "provider": "ollama", "model": m, "reply": text }))
        }
        _ => Err(format!("Unsupported AI provider: {provider}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_aes_gcm_roundtrip_and_tamper_detection() {
        let device_key = [7u8; 32];
        let secrets = VaultSecrets {
            gemini_api_key: "test-gemini-key-value-987654".to_string(),
            meta_access_token: "test-meta-token-abc123".to_string(),
            ..Default::default()
        };

        let (mut env, _key) = seal_vault_envelope(&device_key, Some("4829"), &secrets).unwrap();
        assert!(env.pin_protected);
        assert_eq!(env.cipher, "AES-256-GCM");
        assert_eq!(env.kdf, "argon2id");
        assert!(!env.ciphertext_b64.contains("test-gemini-key"));

        // Correct PIN decrypts cleanly
        let (opened, _) = open_vault_envelope(&device_key, "4829", &env).unwrap();
        assert_eq!(opened.gemini_api_key, "test-gemini-key-value-987654");
        assert_eq!(opened.meta_access_token, "test-meta-token-abc123");

        // Wrong PIN fails
        assert!(open_vault_envelope(&device_key, "0000", &env).is_err());

        // Tampering 1 byte of ciphertext fails GCM auth tag check
        let mut ct = BASE64.decode(&env.ciphertext_b64).unwrap();
        ct[0] ^= 0x55;
        env.ciphertext_b64 = BASE64.encode(ct);
        assert!(open_vault_envelope(&device_key, "4829", &env).is_err());
    }

    #[test]
    fn test_customer_file_encrypt_decrypt_roundtrip() {
        let key = [42u8; 32];
        let original = b"Confidential NID scan PDF bytes 1234567890";
        let encrypted = encrypt_file_bytes_payload(&key, original).unwrap();
        assert_eq!(&encrypted[..4], b"TWI1");
        assert_ne!(&encrypted[..], &original[..]);
        let decrypted = decrypt_file_bytes_payload(&key, &encrypted).unwrap();
        assert_eq!(&decrypted[..], &original[..]);

        // Tampered file fails auth tag
        let mut bad = encrypted.clone();
        let last = bad.len() - 1;
        bad[last] ^= 0xFF;
        assert!(decrypt_file_bytes_payload(&key, &bad).is_err());
    }

    #[test]
    fn test_device_key_creation_is_atomic_and_stable() {
        let dir = tempfile::tempdir().unwrap();
        let k1 = get_or_create_device_key_in(dir.path()).unwrap();
        let k2 = get_or_create_device_key_in(dir.path()).unwrap();
        assert_eq!(k1.len(), 32);
        assert_eq!(*k1, *k2);
    }

    #[test]
    fn test_non_pin_corrupted_vault_auto_heals() {
        let dir = tempfile::tempdir().unwrap();
        let vp = dir.path().join(VAULT_FILE_NAME);
        let old_key = [11u8; 32];
        let new_key = [22u8; 32];

        // Write a non-PIN vault encrypted with old_key (simulating the race condition)
        let (stale_env, _) = seal_vault_envelope(&old_key, None, &VaultSecrets::default()).unwrap();
        write_envelope_atomic(&vp, &stale_env).unwrap();

        // Attempting to open with new_key must auto-heal, back up, and succeed
        let (healed, derived, pin_protected) = recover_or_open_device_vault(&vp, &new_key).unwrap();
        assert!(!pin_protected);
        assert!(vp.with_extension("enc.bak").exists());
        assert!(healed.gemini_api_key.is_empty());

        // Subsequent open with new_key decrypts cleanly
        let env_after = read_envelope(&vp).unwrap();
        let (_reopened, rekey) = open_vault_envelope(&new_key, "", &env_after).unwrap();
        assert_eq!(*derived, *rekey);
    }
}
