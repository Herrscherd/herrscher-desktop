//! Writes the committed TypeScript bindings of the Tauri commands.

use herrscher_desktop::{BindingsError, bindings_file, export_bindings};

fn main() -> Result<(), BindingsError> {
    export_bindings(&bindings_file()?)
}
