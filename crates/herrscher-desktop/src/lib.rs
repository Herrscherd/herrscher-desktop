//! The herrscher desktop app: a Tauri window whose interface talks to the daemon through `herrscher proxy`.

mod bindings;
mod bridge;
mod external;
mod graphics;
mod image_files;

use std::process::ExitCode;

pub use bindings::{BindingsError, bindings_file, export_bindings};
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
    let commands = bindings::builder();
    tauri::Builder::default()
        .manage(bridge::Link::default())
        .invoke_handler(commands.invoke_handler())
        .run(tauri::generate_context!())?;
    Ok(ExitCode::SUCCESS)
}
