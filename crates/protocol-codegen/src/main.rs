//! Regenerates `crates/herrscher-protocol/src/generated.rs` from the protocol schema.

use protocol_codegen::CodegenError;

fn main() -> Result<(), CodegenError> {
    let code = protocol_codegen::generate(&protocol_codegen::read_schema()?)?;
    protocol_codegen::write_output(&code)
}
