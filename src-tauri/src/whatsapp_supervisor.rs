use crate::shop_fs::resolve_workspace_root;
use rand::RngCore;
use serde_json::{json, Value};
use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, State};

pub struct BridgeProcessState {
    inner: Arc<Mutex<Option<RunningBridge>>>,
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
    if let Ok(res_dir) = app.path().resource_dir() {
        let direct = res_dir.join("bridge.cjs");
        if direct.exists() {
            return Ok(direct);
        }
        let nested = res_dir.join("whatsapp-bridge").join("dist").join("bridge.cjs");
        if nested.exists() {
            return Ok(nested);
        }
    }

    let dev_path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("whatsapp-bridge")
        .join("dist")
        .join("bridge.cjs");
    if dev_path.exists() {
        return Ok(dev_path);
    }

    Err("WhatsApp bridge script (bridge.cjs) not found. Please build whatsapp-bridge first."
        .to_string())
}

fn ensure_running(app: &AppHandle, state: &State<BridgeProcessState>) -> Result<(u16, String), String> {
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

    let script = find_bridge_script(app)?;
    let shop_root = resolve_workspace_root(app)?;
    let token = generate_token();

    let mut child = Command::new("node")
        .arg(&script)
        .arg("--port")
        .arg("0")
        .arg("--token")
        .arg(&token)
        .arg("--shop-root")
        .arg(&shop_root)
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("Failed to start Node.js WhatsApp bridge: {e}. Ensure Node.js 20+ is installed."))?;

    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| "Failed to capture bridge stdout".to_string())?;

    let (tx, rx) = std::sync::mpsc::channel::<Result<u16, String>>();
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
        let _ = tx.send(Err("WhatsApp bridge exited before reporting ready".to_string()));
    });

    let port = rx
        .recv_timeout(Duration::from_secs(12))
        .map_err(|_| "Timed out waiting for WhatsApp bridge to start".to_string())??;

    // Wait briefly for /health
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
    .timeout(Duration::from_secs(20));

    let resp = match body {
        Some(payload) => req.send_json(payload),
        None => req.call(),
    }
    .map_err(|e| format!("WhatsApp bridge request failed: {e}"))?;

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
            "printJobs": []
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
