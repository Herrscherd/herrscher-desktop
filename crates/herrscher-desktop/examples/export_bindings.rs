//! Writes the committed TypeScript bindings of the Tauri commands.

use std::error::Error;

use herrscher_desktop::{BINDINGS_HEADER, bindings_file, builder};
use specta_typescript::Typescript;

fn main() -> Result<(), Box<dyn Error>> {
    builder().export(
        Typescript::default().header(BINDINGS_HEADER),
        &bindings_file()?,
    )?;
    Ok(())
}
