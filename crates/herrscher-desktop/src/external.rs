use std::io;

use serde::Serialize;
use specta::Type;
use url::{ParseError, Url};

#[derive(Debug, thiserror::Error)]
pub(crate) enum OpenError {
    #[error("the link is not a valid address: {0}")]
    Malformed(#[source] ParseError),
    #[error("only secure web links (https) can be opened")]
    NotHttps,
    #[error("links carrying credentials are refused")]
    Credentials,
    #[error("the browser could not be started: {0}")]
    Launch(#[source] io::Error),
}

#[derive(Debug, Serialize, Type)]
#[serde(rename_all = "snake_case")]
pub(crate) enum OpenCode {
    Malformed,
    NotHttps,
    Credentials,
    Launch,
}

#[derive(Debug, Serialize, Type)]
pub(crate) struct OpenFailure {
    code: OpenCode,
    detail: String,
}

impl From<OpenError> for OpenFailure {
    fn from(error: OpenError) -> Self {
        let code = match error {
            OpenError::Malformed(_) => OpenCode::Malformed,
            OpenError::NotHttps => OpenCode::NotHttps,
            OpenError::Credentials => OpenCode::Credentials,
            OpenError::Launch(_) => OpenCode::Launch,
        };
        Self {
            code,
            detail: error.to_string(),
        }
    }
}

pub(crate) fn validate(raw: &str) -> Result<Url, OpenError> {
    let url = Url::parse(raw).map_err(OpenError::Malformed)?;
    if url.scheme() != "https" {
        return Err(OpenError::NotHttps);
    }
    if !url.username().is_empty() || url.password().is_some() {
        return Err(OpenError::Credentials);
    }
    Ok(url)
}

#[tauri::command]
pub(crate) fn open_external(url: &str) -> Result<(), OpenFailure> {
    let target = validate(url)?;
    open::that_detached(target.as_str()).map_err(OpenError::Launch)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{OpenError, validate};

    #[test]
    fn accepts_https_links() {
        let accepted = validate("https://github.com/Herrscherd/herrscher-desktop/pull/13")
            .ok()
            .map(|url| url.to_string());
        assert_eq!(
            accepted.as_deref(),
            Some("https://github.com/Herrscherd/herrscher-desktop/pull/13")
        );
    }

    #[test]
    fn refuses_plain_http() {
        assert!(matches!(
            validate("http://example.com"),
            Err(OpenError::NotHttps)
        ));
    }

    #[test]
    fn refuses_javascript_urls() {
        assert!(matches!(
            validate("javascript:alert(1)"),
            Err(OpenError::NotHttps)
        ));
    }

    #[test]
    fn refuses_values_that_are_not_urls() {
        assert!(matches!(
            validate("not a link"),
            Err(OpenError::Malformed(_))
        ));
    }

    #[test]
    fn refuses_links_carrying_credentials() {
        assert!(matches!(
            validate("https://github.com@evil.example/x"),
            Err(OpenError::Credentials)
        ));
    }
}
