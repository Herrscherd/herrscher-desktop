use std::path::Path;

use serde::Serialize;
use specta::Type;
use tauri::Window;

use crate::file_picker::{FilePicker, PickerGone};

const EXTENSIONS: [&str; 4] = ["png", "jpg", "jpeg", "gif"];

#[derive(Debug, thiserror::Error)]
pub(crate) enum AvatarFileError {
    #[error("{0}")]
    NotUnicode(String),
    #[error(transparent)]
    PickerGone(#[from] PickerGone),
}

#[derive(Debug, Serialize, Type, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub(crate) enum AvatarFileCode {
    NotUnicode,
    PickerGone,
}

#[derive(Debug, Serialize, Type)]
pub(crate) struct AvatarFileFailure {
    code: AvatarFileCode,
    detail: String,
}

impl From<AvatarFileError> for AvatarFileFailure {
    fn from(error: AvatarFileError) -> Self {
        let code = match error {
            AvatarFileError::NotUnicode(_) => AvatarFileCode::NotUnicode,
            AvatarFileError::PickerGone(_) => AvatarFileCode::PickerGone,
        };
        Self {
            code,
            detail: error.to_string(),
        }
    }
}

fn text_of(path: &Path) -> Result<String, AvatarFileError> {
    path.to_str()
        .map(str::to_owned)
        .ok_or_else(|| AvatarFileError::NotUnicode(path.to_string_lossy().into_owned()))
}

async fn pick(
    window: &Window,
    title: &str,
    kinds: &str,
) -> Result<Option<String>, AvatarFileError> {
    let picked = FilePicker::default()
        .titled(title)
        .accepting(kinds, &EXTENSIONS)
        .pick_one(window)
        .await?;
    picked.as_deref().map(text_of).transpose()
}

#[tauri::command]
pub(crate) async fn pick_avatar_file(
    window: Window,
    title: &str,
    kinds: &str,
) -> Result<Option<String>, AvatarFileFailure> {
    Ok(pick(&window, title, kinds).await?)
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use super::text_of;

    #[cfg(target_os = "linux")]
    #[test]
    fn a_name_that_is_not_unicode_is_refused_and_shown() {
        use std::ffi::OsStr;
        use std::os::unix::ffi::OsStrExt;

        use super::{AvatarFileCode, AvatarFileFailure};

        let refused = text_of(Path::new(OsStr::from_bytes(b"/rin/d\xffe.png")))
            .map_err(AvatarFileFailure::from);
        assert!(refused.is_err_and(|failure| {
            failure.code == AvatarFileCode::NotUnicode && failure.detail == "/rin/d\u{fffd}e.png"
        }));
    }

    #[test]
    fn a_readable_path_is_given_whole() {
        assert!(text_of(Path::new("/rin/dé.png")).is_ok_and(|path| path == "/rin/dé.png"));
    }
}
