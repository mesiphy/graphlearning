// Module declarations
mod commands;
mod config;
pub mod markdown;
pub mod models;
mod parsers;
mod services;
pub mod vault;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use serde::{Deserialize, Serialize};
// G0-05: DeepSeek API structures
#[derive(Serialize)]
struct DeepSeekRequest {
    model: String,
    messages: Vec<Message>,
}

#[derive(Serialize, Deserialize)]
struct Message {
    role: String,
    content: String,
}

#[derive(Deserialize)]
struct DeepSeekResponse {
    choices: Vec<Choice>,
}

#[derive(Deserialize)]
struct Choice {
    message: Message,
}

// G0-05: Test DeepSeek API call
#[tauri::command]
async fn test_deepseek_api() -> Result<String, String> {
    let api_key = config::store::load_api_key()?;
    let client = reqwest::Client::new();

    let request_body = DeepSeekRequest {
        model: "deepseek-chat".to_string(),
        messages: vec![Message {
            role: "user".to_string(),
            content: "Hello! Please respond with 'API test successful'.".to_string(),
        }],
    };

    let response = client
        .post("https://api.deepseek.com/v1/chat/completions")
        .header("Authorization", format!("Bearer {}", api_key))
        .header("Content-Type", "application/json")
        .json(&request_body)
        .send()
        .await
        .map_err(|e| format!("Request failed: {}", e))?;

    let status = response.status();
    let response_text = response
        .text()
        .await
        .map_err(|e| format!("Failed to read response: {}", e))?;

    if !status.is_success() {
        return Err(format!("API error ({}): {}", status, response_text));
    }

    let parsed: DeepSeekResponse = serde_json::from_str(&response_text)
        .map_err(|e| format!("Failed to parse response: {}", e))?;

    let ai_response = parsed
        .choices
        .first()
        .ok_or("No response from API")?
        .message
        .content
        .clone();

    Ok(format!(
        "✅ DeepSeek API call successful!\n\nStatus: {}\n\nAI Response:\n{}",
        status, ai_response
    ))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .manage(commands::vault::WatcherState::default())
        .manage(commands::vault::LockManagerState::default())
        .manage(commands::session::VaultManagerState::default())
        .manage(commands::operation::SessionOperationState::default())
        .invoke_handler(tauri::generate_handler![
            test_deepseek_api,
            commands::config::get_config,
            commands::config::set_vault_path,
            commands::config::set_theme,
            commands::config::set_api_key,
            commands::config::clear_api_key,
            commands::vault::start_vault_watch,
            commands::vault::stop_vault_watch,
            commands::vault::acquire_file_lock,
            commands::vault::release_file_lock,
            commands::vault::check_file_version,
            commands::vault::get_file_lock_info,
            commands::vault::detect_file_conflict,
            commands::vault::detect_unexpected_file,
            commands::vault::resolve_file_conflict,
            commands::session::load_session,
            commands::session::load_nodes,
            commands::session::load_node,
            commands::session::scan_sessions,
            commands::session::count_nodes,
            commands::node::save_node,
            commands::node::save_session,
            commands::node::load_answer_draft,
            commands::node::update_node_content,
            commands::node::delete_node_subtree,
            commands::node::export_branch_note,
            commands::node::delete_session,
            commands::node::update_node_status,
            commands::data::export_session_canvas,
            commands::data::scan_legacy_import,
            commands::data::import_legacy_sessions,
            commands::ai::create_branch,
            commands::ai::create_learning_session,
            commands::ai::create_root_question,
            commands::ai::retry_branch,
            commands::organizer::organize_session,
            commands::organizer::save_failed_organization,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
