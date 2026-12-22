use std::io;
use std::path::{Path, PathBuf};

use serde::Serialize;

const EXTENSIONS: [&str; 5] = ["png", "jpg", "jpeg", "webp", "gif"];

#[derive(Debug, thiserror::Error)]
pub(crate) enum ImageFilesError {
    #[error("{0}")]
    NotAbsolute(String),
    #[error("{0}")]
    Unreadable(#[source] io::Error),
    #[error("{0}")]
    Empty(String),
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "snake_case")]
pub(crate) enum ImageFilesCode {
    NotAbsolute,
    Unreadable,
    Empty,
}

#[derive(Debug, Serialize)]
pub(crate) struct ImageFilesFailure {
    code: ImageFilesCode,
    detail: String,
}

impl From<ImageFilesError> for ImageFilesFailure {
    fn from(error: ImageFilesError) -> Self {
        let code = match error {
            ImageFilesError::NotAbsolute(_) => ImageFilesCode::NotAbsolute,
            ImageFilesError::Unreadable(_) => ImageFilesCode::Unreadable,
            ImageFilesError::Empty(_) => ImageFilesCode::Empty,
        };
        Self {
            code,
            detail: error.to_string(),
        }
    }
}

fn is_image(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| {
            EXTENSIONS
                .iter()
                .any(|known| extension.eq_ignore_ascii_case(known))
        })
}

fn images_in(folder: &Path) -> Result<Vec<PathBuf>, io::Error> {
    let mut found = Vec::new();
    for entry in folder.read_dir()? {
        let path = entry?.path();
        if is_image(&path) && path.is_file() {
            found.push(path);
        }
    }
    found.sort();
    Ok(found)
}

pub(crate) fn find(raw: &str) -> Result<Vec<PathBuf>, ImageFilesError> {
    let path = Path::new(raw);
    if !path.is_absolute() {
        return Err(ImageFilesError::NotAbsolute(raw.to_owned()));
    }
    let metadata = path.metadata().map_err(ImageFilesError::Unreadable)?;
    let found = if metadata.is_dir() {
        images_in(path).map_err(ImageFilesError::Unreadable)?
    } else if is_image(path) {
        vec![path.to_owned()]
    } else {
        Vec::new()
    };
    if found.is_empty() {
        return Err(ImageFilesError::Empty(raw.to_owned()));
    }
    Ok(found)
}

#[tauri::command(async)]
pub(crate) fn image_files(path: &str) -> Result<Vec<PathBuf>, ImageFilesFailure> {
    Ok(find(path)?)
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use super::{ImageFilesError, find, is_image};

    #[test]
    fn accepts_the_formats_the_bank_reads() {
        assert!(is_image(Path::new("/lot/dice.png")));
        assert!(is_image(Path::new("/lot/dice.JPEG")));
        assert!(!is_image(Path::new("/lot/dice.svg")));
        assert!(!is_image(Path::new("/lot/png")));
    }

    #[test]
    fn refuses_a_relative_path() {
        assert!(matches!(
            find("lot/dice.png"),
            Err(ImageFilesError::NotAbsolute(_))
        ));
    }

    #[test]
    fn refuses_a_path_that_does_not_exist() {
        let missing = Path::new(env!("CARGO_MANIFEST_DIR")).join("missing.png");
        assert!(matches!(
            find(&missing.to_string_lossy()),
            Err(ImageFilesError::Unreadable(_))
        ));
    }

    #[test]
    fn lists_only_the_images_of_a_folder_in_order() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("icons");
        assert!(
            find(&folder.to_string_lossy()).is_ok_and(|found| {
                found.is_sorted() && found.iter().all(|path| is_image(path))
            })
        );
    }

    #[test]
    fn refuses_a_folder_without_images() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
        assert!(matches!(
            find(&folder.to_string_lossy()),
            Err(ImageFilesError::Empty(_))
        ));
    }
}
