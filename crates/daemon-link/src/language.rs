use serde::{Deserialize, Serialize};
use specta::Type;

/// A language the daemon answers in, sent as its BCP 47 tag.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    /// English, tag `en`.
    En,
    /// French, tag `fr`.
    Fr,
}

impl Language {
    pub(crate) const fn tag(self) -> &'static str {
        match self {
            Self::En => "en",
            Self::Fr => "fr",
        }
    }
}
