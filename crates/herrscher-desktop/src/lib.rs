//! The herrscher desktop app: a Tauri window whose interface talks to the daemon through `herrscher proxy`.

mod attachments;
mod avatar_file;
mod bindings;
mod bridge;
mod editor;
mod external;
mod file_picker;
mod graphics;
mod image_files;
mod text_export;

use std::process::ExitCode;

pub use bindings::{BINDINGS_HEADER, bindings_file, builder};
pub use tauri::Error as AppError;
use tauri::{Manager, RunEvent};

/// Opens the window and returns once it is closed.
///
/// # Errors
///
/// Fails when the window or its webview cannot be created.
pub fn run() -> Result<ExitCode, AppError> {
    if let Some(code) = graphics::relaunch_with_safe_renderer() {
        return Ok(code);
    }
    let staging = attachments::Staging::default();
    staging.sweep();
    let commands = builder();
    tauri::Builder::default()
        .manage(bridge::Link::default())
        .manage(staging)
        .invoke_handler(commands.invoke_handler())
        .build(tauri::generate_context!())?
        .run(|app, event| {
            if matches!(event, RunEvent::Exit) {
                app.state::<attachments::Staging>().close();
            }
        });
    Ok(ExitCode::SUCCESS)
}
