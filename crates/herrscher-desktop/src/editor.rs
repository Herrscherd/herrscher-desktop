use std::io;
use std::path::{Path, PathBuf};

use serde::Serialize;
use specta::Type;

const EDITORS: [&str; 5] = ["code", "cursor", "zed", "codium", "windsurf"];

#[derive(Debug, thiserror::Error)]
pub(crate) enum EditorError {
    #[error("{0}")]
    NotAbsolute(String),
    #[error("{0}")]
    NotAFolder(String),
    #[error("{0}")]
    NoneInstalled(String),
    #[error("{0}")]
    Launch(#[source] io::Error),
}

#[derive(Debug, Serialize, Type)]
#[serde(rename_all = "snake_case")]
pub(crate) enum EditorCode {
    NotAbsolute,
    NotAFolder,
    NoneInstalled,
    Launch,
}

#[derive(Debug, Serialize, Type)]
pub(crate) struct EditorFailure {
    code: EditorCode,
    detail: String,
}

impl From<EditorError> for EditorFailure {
    fn from(error: EditorError) -> Self {
        let code = match error {
            EditorError::NotAbsolute(_) => EditorCode::NotAbsolute,
            EditorError::NotAFolder(_) => EditorCode::NotAFolder,
            EditorError::NoneInstalled(_) => EditorCode::NoneInstalled,
            EditorError::Launch(_) => EditorCode::Launch,
        };
        Self {
            code,
            detail: error.to_string(),
        }
    }
}

fn folder_of(raw: &str) -> Result<PathBuf, EditorError> {
    let folder = Path::new(raw);
    if !folder.is_absolute() {
        return Err(EditorError::NotAbsolute(raw.to_owned()));
    }
    if !folder.is_dir() {
        return Err(EditorError::NotAFolder(raw.to_owned()));
    }
    Ok(folder.to_owned())
}

fn launch_first(mut launch: impl FnMut(&str) -> io::Result<()>) -> Result<(), EditorError> {
    for editor in EDITORS {
        match launch(editor) {
            Err(error) if error.kind() == io::ErrorKind::NotFound => {}
            outcome => return outcome.map_err(EditorError::Launch),
        }
    }
    Err(EditorError::NoneInstalled(EDITORS.join(", ")))
}

#[tauri::command(async)]
pub(crate) fn open_in_editor(folder: &str) -> Result<(), EditorFailure> {
    let folder = folder_of(folder)?;
    launch_first(|editor| open::with_detached(&folder, editor))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use std::io;
    use std::path::Path;

    use super::{EDITORS, EditorError, folder_of, launch_first};

    fn missing() -> io::Error {
        io::Error::from(io::ErrorKind::NotFound)
    }

    #[test]
    fn refuses_a_relative_folder() {
        assert!(matches!(
            folder_of("projets/herrscher"),
            Err(EditorError::NotAbsolute(_))
        ));
    }

    #[test]
    fn refuses_a_file_and_a_folder_that_is_gone() {
        let manifest = Path::new(env!("CARGO_MANIFEST_DIR")).join("Cargo.toml");
        for path in [manifest.clone(), manifest.join("gone")] {
            assert!(matches!(
                folder_of(&path.to_string_lossy()),
                Err(EditorError::NotAFolder(_))
            ));
        }
    }

    #[test]
    fn falls_back_to_the_next_editor_when_one_is_not_installed() {
        let mut tried = Vec::new();
        let outcome = launch_first(|editor| {
            tried.push(editor.to_owned());
            if editor == "zed" {
                Ok(())
            } else {
                Err(missing())
            }
        });
        assert!(matches!(outcome, Ok(())));
        assert_eq!(tried, ["code", "cursor", "zed"]);
    }

    #[test]
    fn stops_at_an_installed_editor_that_does_not_start() {
        let mut tried = 0_usize;
        let outcome = launch_first(|_| {
            tried = tried.saturating_add(1);
            Err(io::Error::from(io::ErrorKind::PermissionDenied))
        });
        assert!(matches!(outcome, Err(EditorError::Launch(_))));
        assert_eq!(tried, 1);
    }

    #[test]
    fn names_every_editor_it_looked_for() {
        let outcome = launch_first(|_| Err(missing()));
        assert!(matches!(
            outcome,
            Err(EditorError::NoneInstalled(names)) if EDITORS.iter().all(|editor| names.contains(editor))
        ));
    }
}
