use serde::{Deserialize, Serialize};

/// A language the daemon answers in, sent as its BCP 47 tag.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    /// English, tag `en`.
    En,
    /// French, tag `fr`.
    Fr,
}
