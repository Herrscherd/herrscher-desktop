//! Starts the herrscher desktop window.

use std::process::ExitCode;

fn main() -> Result<ExitCode, herrscher_desktop::AppError> {
    herrscher_desktop::run()
}
