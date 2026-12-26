use std::path::{Path, PathBuf};
use std::{env, io};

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

fn first_installed(folders: &[PathBuf]) -> Option<&'static str> {
    EDITORS
        .into_iter()
        .find(|editor| folders.iter().any(|folder| folder.join(editor).is_file()))
}

#[tauri::command(async)]
pub(crate) fn installed_editor() -> Option<&'static str> {
    let folders: Vec<PathBuf> = env::split_paths(&env::var_os("PATH")?).collect();
    first_installed(&folders)
}

#[cfg(test)]
mod tests {
    use std::path::Path;
    use std::{env, fs, io, process};

    use super::{EDITORS, EditorError, first_installed, folder_of, launch_first};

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
    fn falls_back_to_the_next_editor_when_one_is_not_installed() -> Result<(), EditorError> {
        let mut tried = Vec::new();
        launch_first(|editor| {
            tried.push(editor.to_owned());
            if editor == "zed" {
                Ok(())
            } else {
                Err(missing())
            }
        })?;
        assert_eq!(tried, ["code", "cursor", "zed"]);
        Ok(())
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
    fn finds_the_first_editor_of_the_list_whatever_the_folder_order() -> io::Result<()> {
        let root = env::temp_dir().join(format!("herrscher-editors-{}", process::id()));
        let (late, early) = (root.join("late"), root.join("early"));
        for (folder, editor) in [(&late, "zed"), (&early, "cursor")] {
            fs::create_dir_all(folder)?;
            fs::write(folder.join(editor), "")?;
        }
        let found = first_installed(&[late.clone(), early]);
        let alone = first_installed(&[late]);
        fs::remove_dir_all(&root)?;
        assert_eq!((found, alone), (Some("cursor"), Some("zed")));
        assert_eq!(first_installed(&[root]), None);
        Ok(())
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
