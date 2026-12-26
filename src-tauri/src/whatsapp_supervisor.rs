use crate::security::{get_bridge_secrets_payload, VaultState};
use crate::shop_fs::{resolve_workspace_root, strip_extended_prefix};
use crate::updater::portable_node_path;
use rand::RngCore;
use serde_json::{json, Value};
use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, State};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

pub struct BridgeProcessState {
    inner: Arc<Mutex<Option<RunningBridge>>>,
    last_stderr: Arc<Mutex<Vec<String>>>,
}

struct RunningBridge {
    child: Child,
    port: u16,
    token: String,
}

impl Default for BridgeProcessState {
    fn default() -> Self {
        Self {
            inner: Arc::new(Mutex::new(None)),
            last_stderr: Arc::new(Mutex::new(Vec::new())),
        }
    }
}

impl BridgeProcessState {
    pub fn stop_inner(&self) {
        if let Ok(mut guard) = self.inner.lock() {
            if let Some(mut running) = guard.take() {
                let _ = running.child.kill();
                let _ = running.child.wait();
            }
        }
    }
}

fn generate_token() -> String {
    let mut bytes = [0u8; 24];
    rand::thread_rng().fill_bytes(&mut bytes);
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn find_bridge_script(app: &AppHandle) -> Result<PathBuf, String> {
    if let Ok(res_dir_raw) = app.path().resource_dir() {
        let res_dir = strip_extended_prefix(&res_dir_raw);
        // Tauri v2 maps relative parent resource paths (../whatsapp-bridge/...) under _up_/
        let up_path = res_dir
            .join("_up_")
            .join("whatsapp-bridge")
            .join("dist")
            .join("bridge.cjs");
        if up_path.exists() {
            return Ok(strip_extended_prefix(&up_path));
        }
        let direct = res_dir.join("bridge.cjs");
        if direct.exists() {
            return Ok(strip_extended_prefix(&direct));
        }
        let nested = res_dir
            .join("whatsapp-bridge")
            .join("dist")
            .join("bridge.cjs");
        if nested.exists() {
            return Ok(strip_extended_prefix(&nested));
        }
    }

    let dev_path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("whatsapp-bridge")
        .join("dist")
        .join("bridge.cjs");
    if dev_path.exists() {
        return Ok(strip_extended_prefix(&dev_path));
    }

    Err("WhatsApp bridge script (bridge.cjs) not found inside app resources.".to_string())
}

fn resolve_node_executable(app: &AppHandle) -> Result<PathBuf, String> {
    if let Ok(portable) = portable_node_path(app) {
        let clean = strip_extended_prefix(&portable);
        if clean.exists() {
            return Ok(clean);
        }
    }

    #[cfg(target_os = "windows")]
    {
        let mut candidates: Vec<PathBuf> = vec![
            PathBuf::from(r"C:\Program Files\nodejs\node.exe"),
            PathBuf::from(r"C:\Program Files (x86)\nodejs\node.exe"),
        ];
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            candidates.push(
                PathBuf::from(local)
                    .join("Programs")
                    .join("nodejs")
                    .join("node.exe"),
            );
        }
        if let Ok(path_env) = std::env::var("PATH") {
            for entry in std::env::split_paths(&path_env) {
                candidates.push(entry.join("node.exe"));
            }
        }
        for c in candidates {
            let clean = strip_extended_prefix(&c);
            if clean.exists() {
                return Ok(clean);
            }
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        if Command::new("node")
            .arg("--version")
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .is_ok_and(|s| s.success())
        {
            return Ok(PathBuf::from("node"));
        }
    }

    Err(
        "NODE_RUNTIME_MISSING: Portable Node.js runtime is required to run WhatsApp Bridge. Click Allow & Download to install it automatically."
            .to_string(),
    )
}

fn push_vault_config(port: u16, token: &str, secrets_json: Value) {
    let url = format!("http://127.0.0.1:{port}/vault-config");
    let _ = ureq::post(&url)
        .set("X-Bridge-Token", token)
        .timeout(Duration::from_secs(5))
        .send_json(secrets_json);
}

pub fn sync_vault_to_running_bridge(state: &BridgeProcessState, secrets_json: Value) {
    let coords = state.inner.lock().ok().and_then(|mut g| {
        let r = g.as_mut()?;
        if matches!(r.child.try_wait(), Ok(None)) {
            Some((r.port, r.token.clone()))
        } else {
            None
        }
    });
    if let Some((port, token)) = coords {
        push_vault_config(port, &token, secrets_json);
    }
}

fn ensure_running(
    app: &AppHandle,
    state: &State<BridgeProcessState>,
) -> Result<(u16, String), String> {
    {
        let mut guard = state
            .inner
            .lock()
            .map_err(|_| "Bridge lock poisoned".to_string())?;
        if let Some(ref mut running) = *guard {
            if matches!(running.child.try_wait(), Ok(None)) {
                return Ok((running.port, running.token.clone()));
            }
            *guard = None;
        }
    }

    let script = strip_extended_prefix(&find_bridge_script(app)?);
    let shop_root = strip_extended_prefix(&resolve_workspace_root(app)?);
    let node_bin = strip_extended_prefix(&resolve_node_executable(app)?);
    let token = generate_token();

    if let Ok(mut errs) = state.last_stderr.lock() {
        errs.clear();
    }

    let mut cmd = Command::new(&node_bin);
    cmd.arg(&script)
        .arg("--port")
        .arg("0")
        .arg("--token")
        .arg(&token)
        .arg("--shop-root")
        .arg(&shop_root)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    if let Some(parent) = script.parent() {
        cmd.current_dir(strip_extended_prefix(parent));
    }

    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = cmd.spawn().map_err(|e| {
        format!(
            "NODE_RUNTIME_MISSING: Could not launch Node.js WhatsApp engine ({}): {e}",
            node_bin.display()
        )
    })?;

    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| "Failed to capture WhatsApp engine output".to_string())?;

    if let Some(stderr) = child.stderr.take() {
        let stderr_buf = Arc::clone(&state.last_stderr);
        std::thread::spawn(move || {
            let reader = BufReader::new(stderr);
            for line in reader.lines().map_while(Result::ok) {
                if let Ok(mut errs) = stderr_buf.lock() {
                    errs.push(line);
                    if errs.len() > 20 {
                        errs.remove(0);
                    }
                }
            }
        });
    }

    let (tx, rx) = std::sync::mpsc::channel::<Result<u16, String>>();
    let stderr_for_err = Arc::clone(&state.last_stderr);
    std::thread::spawn(move || {
        let reader = BufReader::new(stdout);
        for line in reader.lines().map_while(Result::ok) {
            if let Ok(val) = serde_json::from_str::<Value>(&line) {
                if val.get("ready").and_then(Value::as_bool) == Some(true) {
                    if let Some(port) = val.get("port").and_then(Value::as_u64) {
                        let _ = tx.send(Ok(port as u16));
                        return;
                    }
                }
            }
        }
        let err_tail = stderr_for_err
            .lock()
            .ok()
            .map(|e| e.join(" | "))
            .unwrap_or_default();
        let msg = if err_tail.is_empty() {
            "WhatsApp engine stopped before becoming ready. Please retry.".to_string()
        } else {
            let short: String = err_tail.chars().take(240).collect();
            format!("WhatsApp engine could not start cleanly. Details: {short}")
        };
        let _ = tx.send(Err(msg));
    });

    let port = rx
        .recv_timeout(Duration::from_secs(15))
        .map_err(|_| "WhatsApp engine startup timed out. Please retry.".to_string())??;

    let start = Instant::now();
    while start.elapsed() < Duration::from_secs(5) {
        if ureq::get(&format!("http://127.0.0.1:{port}/health"))
            .timeout(Duration::from_secs(1))
            .call()
            .is_ok()
        {
            break;
        }
        std::thread::sleep(Duration::from_millis(120));
    }

    if let Some(vault_state) = app.try_state::<VaultState>() {
        if let Some(secrets_json) = get_bridge_secrets_payload(app, &vault_state) {
            push_vault_config(port, &token, secrets_json);
        }
    }

    let mut guard = state
        .inner
        .lock()
        .map_err(|_| "Bridge lock poisoned".to_string())?;
    *guard = Some(RunningBridge {
        child,
        port,
        token: token.clone(),
    });
    Ok((port, token))
}

fn bridge_request(
    app: &AppHandle,
    state: &State<BridgeProcessState>,
    method: &str,
    path: &str,
    body: Option<Value>,
) -> Result<Value, String> {
    let (port, token) = ensure_running(app, state)?;
    let url = format!("http://127.0.0.1:{port}{path}");
    let req = match method {
        "POST" => ureq::post(&url),
        _ => ureq::get(&url),
    }
    .set("X-Bridge-Token", &token)
    .timeout(Duration::from_secs(25));

    let resp = match body {
        Some(payload) => req.send_json(payload),
        None => req.call(),
    }
    .map_err(|e| match e {
        ureq::Error::Status(_, r) => {
            let msg = r
                .into_json::<Value>()
                .ok()
                .and_then(|v| v.get("error").and_then(Value::as_str).map(String::from))
                .unwrap_or_else(|| "WhatsApp bridge rejected the request".to_string());
            msg
        }
        other => format!("WhatsApp bridge request failed: {other}"),
    })?;

    resp.into_json::<Value>()
        .map_err(|e| format!("Invalid JSON from WhatsApp bridge: {e}"))
}

#[tauri::command]
pub fn whatsapp_start(app: AppHandle, state: State<BridgeProcessState>) -> Result<Value, String> {
    bridge_request(&app, &state, "POST", "/connect", Some(json!({})))
}

#[tauri::command]
pub fn whatsapp_stop(state: State<BridgeProcessState>) -> Result<Value, String> {
    state.stop_inner();
    Ok(json!({ "ok": true, "connectionState": "disconnected" }))
}

#[tauri::command]
pub fn whatsapp_logout(app: AppHandle, state: State<BridgeProcessState>) -> Result<Value, String> {
    bridge_request(&app, &state, "POST", "/logout", Some(json!({})))
}

#[tauri::command]
pub fn whatsapp_request_pairing_code(
    app: AppHandle,
    state: State<BridgeProcessState>,
    phone: String,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        "/pair-code",
        Some(json!({ "phone": phone })),
    )
}

#[tauri::command]
pub fn whatsapp_status(app: AppHandle, state: State<BridgeProcessState>) -> Result<Value, String> {
    let is_running = state
        .inner
        .lock()
        .ok()
        .and_then(|mut g| g.as_mut().map(|r| matches!(r.child.try_wait(), Ok(None))))
        .unwrap_or(false);
    if !is_running {
        return Ok(json!({
            "connectionState": "disconnected",
            "qrDataUrl": null,
            "connectedPhone": null,
            "connectedName": null,
            "pendingPrintJobs": 0
        }));
    }
    bridge_request(&app, &state, "GET", "/status", None)
}

#[tauri::command]
pub fn whatsapp_get_state(
    app: AppHandle,
    state: State<BridgeProcessState>,
) -> Result<Value, String> {
    let is_running = state
        .inner
        .lock()
        .ok()
        .and_then(|mut g| g.as_mut().map(|r| matches!(r.child.try_wait(), Ok(None))))
        .unwrap_or(false);
    if !is_running {
        return Ok(json!({
            "status": {
                "connectionState": "disconnected",
                "qrDataUrl": null,
                "connectedPhone": null,
                "connectedName": null
            },
            "messages": [],
            "files": [],
            "printJobs": [],
            "pendingDownloads": [],
            "downloadPolicy": "ask_above_mb",
            "maxAutoDownloadMb": 10
        }));
    }
    bridge_request(&app, &state, "GET", "/state", None)
}

#[tauri::command]
pub fn whatsapp_approve_print_job(
    app: AppHandle,
    state: State<BridgeProcessState>,
    job_id: String,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        &format!("/print-jobs/{job_id}/approve"),
        Some(json!({})),
    )
}

#[tauri::command]
pub fn whatsapp_customer_confirm_job(
    app: AppHandle,
    state: State<BridgeProcessState>,
    job_id: String,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        &format!("/print-jobs/{job_id}/customer-confirm"),
        Some(json!({})),
    )
}

#[tauri::command]
pub fn whatsapp_mark_job_printed(
    app: AppHandle,
    state: State<BridgeProcessState>,
    job_id: String,
    printer_name: Option<String>,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        &format!("/print-jobs/{job_id}/mark-printed"),
        Some(json!({ "printerName": printer_name })),
    )
}

#[tauri::command]
pub fn whatsapp_handover_job(
    app: AppHandle,
    state: State<BridgeProcessState>,
    job_id: String,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        &format!("/print-jobs/{job_id}/handover"),
        Some(json!({})),
    )
}

#[tauri::command]
pub fn whatsapp_dismiss_print_job(
    app: AppHandle,
    state: State<BridgeProcessState>,
    job_id: String,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        &format!("/print-jobs/{job_id}/dismiss"),
        Some(json!({})),
    )
}

#[tauri::command]
pub fn whatsapp_send_message(
    app: AppHandle,
    state: State<BridgeProcessState>,
    phone: String,
    text: String,
    customer_name: Option<String>,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        "/send",
        Some(json!({ "phone": phone, "text": text, "customerName": customer_name })),
    )
}

#[tauri::command]
pub fn whatsapp_test_ai(
    app: AppHandle,
    state: State<BridgeProcessState>,
    message: String,
    file_name: Option<String>,
    page_count: Option<u32>,
    shop_context: Option<Value>,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        "/ai/test",
        Some(json!({
            "message": message,
            "fileName": file_name,
            "pageCount": page_count,
            "shopContext": shop_context
        })),
    )
}

#[tauri::command]
pub fn whatsapp_cloud_api_test(
    app: AppHandle,
    state: State<BridgeProcessState>,
) -> Result<Value, String> {
    bridge_request(&app, &state, "POST", "/cloud-api/test", Some(json!({})))
}

#[tauri::command]
pub fn whatsapp_cloud_api_send(
    app: AppHandle,
    state: State<BridgeProcessState>,
    phone: String,
    text: String,
    template_name: Option<String>,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        "/cloud-api/send",
        Some(json!({ "phone": phone, "text": text, "templateName": template_name })),
    )
}

#[tauri::command]
pub fn whatsapp_gateway_send(
    app: AppHandle,
    state: State<BridgeProcessState>,
    phone: String,
    text: String,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        "/gateway-api/send",
        Some(json!({ "phone": phone, "text": text })),
    )
}

#[tauri::command]
pub fn whatsapp_webhook_test(
    app: AppHandle,
    state: State<BridgeProcessState>,
) -> Result<Value, String> {
    bridge_request(&app, &state, "POST", "/webhooks/test", Some(json!({})))
}

#[tauri::command]
pub fn whatsapp_get_suggestions(
    app: AppHandle,
    state: State<BridgeProcessState>,
    message: String,
    customer_name: Option<String>,
    has_file: Option<bool>,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        "/ai/suggestions",
        Some(json!({
            "message": message,
            "customerName": customer_name,
            "hasFile": has_file.unwrap_or(false)
        })),
    )
}

#[tauri::command]
pub fn whatsapp_accept_download(
    app: AppHandle,
    state: State<BridgeProcessState>,
    download_id: String,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        &format!("/pending-downloads/{download_id}/accept"),
        Some(json!({})),
    )
}

#[tauri::command]
pub fn whatsapp_reject_download(
    app: AppHandle,
    state: State<BridgeProcessState>,
    download_id: String,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        &format!("/pending-downloads/{download_id}/reject"),
        Some(json!({})),
    )
}

#[tauri::command]
pub fn whatsapp_update_download_policy(
    app: AppHandle,
    state: State<BridgeProcessState>,
    policy: String,
    max_auto_mb: Option<u32>,
) -> Result<Value, String> {
    bridge_request(
        &app,
        &state,
        "POST",
        "/download-policy",
        Some(json!({
            "policy": policy,
            "maxAutoMb": max_auto_mb.unwrap_or(10)
        })),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;

    #[test]
    fn test_node_launch_with_stripped_extended_prefix() {
        let dir = tempfile::tempdir().unwrap();
        let script = dir.path().join("ok.cjs");
        std::fs::write(&script, "console.log('TWI_NODE_OK');").unwrap();

        #[cfg(target_os = "windows")]
        let extended = PathBuf::from(format!(r"\\?\{}", script.display()));
        #[cfg(not(target_os = "windows"))]
        let extended = script.clone();

        let cleaned = strip_extended_prefix(&extended);
        assert!(!cleaned.to_string_lossy().starts_with(r"\\?\"));

        let out = Command::new("node").arg(&cleaned).output();
        if let Ok(output) = out {
            assert!(
                output.status.success(),
                "node stderr: {}",
                String::from_utf8_lossy(&output.stderr)
            );
            assert!(String::from_utf8_lossy(&output.stdout).contains("TWI_NODE_OK"));
        }
        let _ = Path::new("");
    }
}
