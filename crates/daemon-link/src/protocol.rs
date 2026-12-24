use herrscher_protocol::PROTOCOL_VERSION;
use serde::Deserialize;

use crate::error::LinkError;

#[derive(Deserialize)]
struct Envelope {
    #[serde(default)]
    protocol: serde_json::Value,
}

fn declared_version(line: &str) -> Result<Option<i64>, serde_json::Error> {
    let envelope: Envelope = serde_json::from_str(line)?;
    Ok(envelope.protocol.as_i64())
}

pub(crate) fn check_reply(line: &str) -> Result<(), LinkError> {
    let declared = declared_version(line).map_err(LinkError::Malformed)?;
    supported(declared)
}

pub(crate) fn check_event(line: &str) -> Result<(), LinkError> {
    match declared_version(line) {
        Ok(declared) => supported(declared),
        Err(_not_an_object) => supported(None),
    }
}

fn supported(declared: Option<i64>) -> Result<(), LinkError> {
    match declared {
        Some(PROTOCOL_VERSION) => Ok(()),
        daemon => Err(LinkError::ProtocolUnsupported {
            daemon,
            supported: PROTOCOL_VERSION,
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const RESPONSE: &str = r#"{"protocol":2,"ok":"sessions listed"}"#;

    #[test]
    fn the_declared_version_is_read_alone() {
        assert_eq!(declared_version(RESPONSE).expect("json"), Some(2));
        assert_eq!(
            declared_version(r#"{"protocol":3}"#).expect("json"),
            Some(3)
        );
    }

    #[test]
    fn a_line_without_a_protocol_declares_no_version() {
        assert_eq!(declared_version(r#"{"ok":"done"}"#).expect("json"), None);
    }

    #[test]
    fn a_protocol_that_is_not_an_integer_declares_no_version() {
        assert_eq!(declared_version(r#"{"protocol":"2"}"#).expect("json"), None);
    }

    #[test]
    fn a_line_that_is_not_an_object_is_an_error() {
        declared_version("[1,2]").expect_err("an array is not an object");
        declared_version("not json").expect_err("text is not JSON");
    }
}
