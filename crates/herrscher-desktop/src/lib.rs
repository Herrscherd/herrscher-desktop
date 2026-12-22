//! The herrscher desktop app: a Tauri window whose interface talks to the daemon through `herrscher proxy`.

mod bridge;
mod external;
mod graphics;
mod image_files;

use std::process::ExitCode;

pub use tauri::Error as AppError;

/// Opens the window and returns once it is closed.
///
/// # Errors
///
/// Fails when the window or its webview cannot be created.
pub fn run() -> Result<ExitCode, AppError> {
    if let Some(code) = graphics::relaunch_with_safe_renderer() {
        return Ok(code);
    }
    tauri::Builder::default()
        .manage(bridge::Link::default())
        .invoke_handler(tauri::generate_handler![
            bridge::daemon_command,
            bridge::daemon_start,
            bridge::daemon_events,
            bridge::daemon_events_stop,
            external::open_external,
            image_files::image_files
        ])
        .run(tauri::generate_context!())?;
    Ok(ExitCode::SUCCESS)
}
