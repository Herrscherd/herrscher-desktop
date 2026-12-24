//! Types of the herrscher daemon protocol, generated from `schema/protocol.schema.json`.

#[rustfmt::skip]
mod generated;

pub use generated::*;

#[cfg(test)]
mod tests {
    use super::*;

    const RESPONSE: &str = r#"{"protocol":2,"ok":"sessions listed"}"#;

    #[test]
    fn the_supported_version_is_the_schema_version() {
        assert_eq!(PROTOCOL_VERSION, 2);
    }

    #[test]
    fn the_generated_module_is_the_output_of_the_schema() {
        let schema = protocol_codegen::read_schema().expect("the schema is readable");
        let regenerated = protocol_codegen::generate(&schema).expect("the schema generates");
        assert_eq!(
            regenerated,
            include_str!("generated.rs"),
            "src/generated.rs is stale: run `cargo run -p protocol-codegen`"
        );
    }

    #[test]
    fn a_response_decodes_with_its_protocol_version() {
        let response: CommandResponse = serde_json::from_str(RESPONSE).expect("decodes");
        assert_eq!(response.ok.as_deref(), Some("sessions listed"));
        assert_eq!(*response.protocol, PROTOCOL_VERSION);
    }

    #[test]
    fn a_field_the_schema_does_not_know_is_ignored() {
        let line = r#"{"protocol":2,"ok":"done","added_later":true}"#;
        let response: CommandResponse = serde_json::from_str(line).expect("tolerant reader");
        assert_eq!(response.ok.as_deref(), Some("done"));
    }

    #[test]
    fn a_menu_value_decodes_into_its_payload() {
        let value = r#"{"prompt":"Pick","options":[]}"#;
        let decoded = ContentPayload::decode("menu", value);
        assert!(matches!(decoded, Some(Ok(ContentPayload::Menu(_)))));
    }

    #[test]
    fn an_event_without_structured_value_has_no_payload() {
        assert!(ContentPayload::decode("chunk", "hello").is_none());
    }
}
