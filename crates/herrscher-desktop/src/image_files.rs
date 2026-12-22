use std::io;
use std::path::{Path, PathBuf};

use serde::Serialize;

const EXTENSIONS: [&str; 5] = ["png", "jpg", "jpeg", "webp", "gif"];
const MOST_IMAGES: usize = 1000;

#[derive(Debug, thiserror::Error)]
pub(crate) enum ImageFilesError {
    #[error("{0}")]
    NotAbsolute(String),
    #[error("{0}")]
    Unreadable(#[source] io::Error),
    #[error("{0}")]
    Empty(String),
    #[error("{0}")]
    TooMany(usize),
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "snake_case")]
pub(crate) enum ImageFilesCode {
    NotAbsolute,
    Unreadable,
    Empty,
    TooMany,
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
            ImageFilesError::TooMany(_) => ImageFilesCode::TooMany,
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
        let entry = entry?;
        let path = entry.path();
        if is_image(&path) && entry.file_type()?.is_file() {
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
    if found.len() > MOST_IMAGES {
        return Err(ImageFilesError::TooMany(MOST_IMAGES));
    }
    Ok(found)
}

#[tauri::command(async)]
pub(crate) fn image_files(path: &str) -> Result<Vec<PathBuf>, ImageFilesFailure> {
    Ok(find(path)?)
}

#[cfg(test)]
mod tests {
    #[cfg(unix)]
    use std::os::unix::fs::symlink;
    use std::path::{Path, PathBuf};
    use std::{env, fs, io, process};

    use super::{ImageFilesError, MOST_IMAGES, find, is_image};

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

    struct Folder(PathBuf);

    impl Folder {
        fn new(name: &str) -> Result<Self, io::Error> {
            let root = env::temp_dir().join(format!("image-files-{name}-{}", process::id()));
            fs::create_dir_all(&root)?;
            Ok(Self(root))
        }

        fn found(&self) -> Result<Vec<PathBuf>, ImageFilesError> {
            find(&self.0.to_string_lossy())
        }
    }

    impl Drop for Folder {
        fn drop(&mut self) {
            fs::remove_dir_all(&self.0).unwrap_or_default();
        }
    }

    #[cfg(unix)]
    #[test]
    fn leaves_a_link_of_a_folder_out() -> Result<(), io::Error> {
        let folder = Folder::new("link")?;
        let dice = folder.0.join("dice.png");
        fs::write(&dice, b"")?;
        symlink(&dice, folder.0.join("link.png"))?;
        assert!(folder.found().is_ok_and(|found| found == [dice]));
        Ok(())
    }

    #[test]
    fn refuses_a_folder_that_holds_too_many_images() -> Result<(), io::Error> {
        let folder = Folder::new("many")?;
        for index in 0..=MOST_IMAGES {
            fs::write(folder.0.join(format!("{index}.png")), b"")?;
        }
        assert!(matches!(
            folder.found(),
            Err(ImageFilesError::TooMany(MOST_IMAGES))
        ));
        Ok(())
    }
}
