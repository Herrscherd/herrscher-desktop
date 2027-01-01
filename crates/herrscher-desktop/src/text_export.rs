use std::io;
use std::path::Path;

use serde::Serialize;
use specta::Type;
use tauri::Window;
use tokio::fs;

use crate::file_picker::{FilePicker, PickerGone};

#[derive(Debug, thiserror::Error)]
pub(crate) enum TextExportError {
    #[error("{path}: {source}")]
    NotWritten { path: String, source: io::Error },
    #[error(transparent)]
    PickerGone(#[from] PickerGone),
}

#[derive(Debug, Serialize, Type, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub(crate) enum TextExportCode {
    NotWritten,
    PickerGone,
}

#[derive(Debug, Serialize, Type)]
pub(crate) struct TextExportFailure {
    code: TextExportCode,
    detail: String,
}

impl From<TextExportError> for TextExportFailure {
    fn from(error: TextExportError) -> Self {
        let code = match error {
            TextExportError::NotWritten { .. } => TextExportCode::NotWritten,
            TextExportError::PickerGone(_) => TextExportCode::PickerGone,
        };
        Self {
            code,
            detail: error.to_string(),
        }
    }
}

async fn write(path: &Path, content: &str) -> Result<String, TextExportError> {
    let shown = path.to_string_lossy().into_owned();
    match fs::write(path, content).await {
        Ok(()) => Ok(shown),
        Err(source) => Err(TextExportError::NotWritten {
            path: shown,
            source,
        }),
    }
}

async fn save(
    window: &Window,
    title: &str,
    name: &str,
    content: &str,
) -> Result<Option<String>, TextExportError> {
    let picked = FilePicker::default()
        .titled(title)
        .named(name)
        .pick_destination(window)
        .await?;
    match picked {
        Some(path) => write(&path, content).await.map(Some),
        None => Ok(None),
    }
}

#[tauri::command]
pub(crate) async fn save_text_file(
    window: Window,
    title: &str,
    name: &str,
    content: &str,
) -> Result<Option<String>, TextExportFailure> {
    Ok(save(&window, title, name, content).await?)
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::io;

    use tauri::async_runtime::block_on;
    use tempfile::tempdir;

    use super::{TextExportCode, TextExportFailure, write};

    #[test]
    fn the_chosen_file_holds_the_text_and_its_path_is_given_back() -> io::Result<()> {
        let folder = tempdir()?;
        let path = folder.path().join("mémoire.json");
        let saved = block_on(write(&path, "{\"total\":2}\n"));
        assert!(saved.is_ok_and(|shown| shown == path.to_string_lossy()));
        assert_eq!(fs::read_to_string(&path)?, "{\"total\":2}\n");
        Ok(())
    }

    #[test]
    fn a_folder_that_is_gone_is_refused_with_its_path() -> io::Result<()> {
        let folder = tempdir()?;
        let path = folder.path().join("absent").join("mémoire.json");
        let refused = block_on(write(&path, "")).map_err(TextExportFailure::from);
        assert!(refused.is_err_and(|failure| {
            failure.code == TextExportCode::NotWritten
                && failure.detail.starts_with(&*path.to_string_lossy())
        }));
        Ok(())
    }
}
