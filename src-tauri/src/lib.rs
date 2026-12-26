pub mod printer_scanner;
pub mod security;
pub mod shop_fs;
pub mod updater;
pub mod whatsapp_supervisor;

use security::VaultState;
use tauri::{Manager, RunEvent};
use whatsapp_supervisor::BridgeProcessState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .manage(BridgeProcessState::default())
        .manage(VaultState::default())
        .invoke_handler(tauri::generate_handler![
            shop_fs::get_shop_workspace,
            shop_fs::set_shop_workspace,
            shop_fs::complete_shop_onboarding,
            shop_fs::list_customers,
            shop_fs::upsert_customer,
            shop_fs::delete_customer,
            shop_fs::get_customer_detail,
            shop_fs::save_customer_print,
            shop_fs::save_customer_file,
            shop_fs::update_customer_record,
            shop_fs::delete_customer_record,
            shop_fs::move_customer_record,
            shop_fs::merge_customers,
            shop_fs::rescan_shop_workspace,
            shop_fs::search_all_customer_files,
            shop_fs::read_customer_file_text,
            shop_fs::read_customer_file_base64,
            shop_fs::open_path_in_explorer,
            shop_fs::get_shop_context,
            shop_fs::save_shop_context,
            shop_fs::send_desktop_notification,
            security::get_security_status,
            security::get_vault_secrets_masked,
            security::get_vault_secrets_for_edit,
            security::save_vault_secrets,
            security::set_vault_pin,
            security::unlock_vault,
            security::lock_vault,
            security::remove_vault_pin,
            security::reset_vault,
            security::encrypt_customer_file,
            security::decrypt_customer_file_base64,
            security::decrypt_customer_file_to_disk,
            security::ai_copilot_chat,
            updater::check_app_update,
            updater::download_and_install_update,
            updater::check_node_runtime,
            updater::download_portable_node_runtime,
            whatsapp_supervisor::whatsapp_start,
            whatsapp_supervisor::whatsapp_stop,
            whatsapp_supervisor::whatsapp_logout,
            whatsapp_supervisor::whatsapp_request_pairing_code,
            whatsapp_supervisor::whatsapp_status,
            whatsapp_supervisor::whatsapp_get_state,
            whatsapp_supervisor::whatsapp_approve_print_job,
            whatsapp_supervisor::whatsapp_customer_confirm_job,
            whatsapp_supervisor::whatsapp_mark_job_printed,
            whatsapp_supervisor::whatsapp_handover_job,
            whatsapp_supervisor::whatsapp_dismiss_print_job,
            printer_scanner::list_windows_printers,
            printer_scanner::get_printer_queue_jobs,
            printer_scanner::open_windows_printer_settings,
            printer_scanner::direct_print_file,
            printer_scanner::direct_print_base64,
            printer_scanner::list_windows_scanners,
            printer_scanner::trigger_wia_scan,
            printer_scanner::get_scan_watch_folders,
            printer_scanner::set_scan_watch_folders,
            printer_scanner::list_scanned_files,
            printer_scanner::read_scan_file_base64,
            printer_scanner::assign_scan_to_customer,
            printer_scanner::list_print_tokens,
            printer_scanner::create_print_token,
            printer_scanner::update_print_token_status,
            printer_scanner::lookup_print_token,
            printer_scanner::prepare_portal_staging_pack,
            printer_scanner::convert_word_to_pdf_native,
            whatsapp_supervisor::whatsapp_send_message,
            whatsapp_supervisor::whatsapp_test_ai,
            whatsapp_supervisor::whatsapp_cloud_api_test,
            whatsapp_supervisor::whatsapp_cloud_api_send,
            whatsapp_supervisor::whatsapp_gateway_send,
            whatsapp_supervisor::whatsapp_webhook_test,
            whatsapp_supervisor::whatsapp_get_suggestions,
            whatsapp_supervisor::whatsapp_accept_download,
            whatsapp_supervisor::whatsapp_reject_download,
            whatsapp_supervisor::whatsapp_update_download_policy,
        ])
        .build(tauri::generate_context!())
        .expect("error while building Tech With Ibrahim Tools desktop app");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            if let Some(bridge) = app_handle.try_state::<BridgeProcessState>() {
                bridge.stop_inner();
            }
        }
    });
}
