use std::io;
use std::path::{Path, PathBuf};

use rfd::AsyncFileDialog;
use serde::Serialize;
use specta::Type;
use tauri::WebviewWindow;

const EXTENSIONS: [&str; 5] = ["png", "jpg", "jpeg", "webp", "gif"];
const AVATAR_EXTENSIONS: [&str; 8] = ["png", "PNG", "jpg", "JPG", "jpeg", "JPEG", "gif", "GIF"];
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
    #[error("{0}")]
    NotUnicode(String),
}

#[derive(Debug, Serialize, Type)]
#[serde(rename_all = "snake_case")]
pub(crate) enum ImageFilesCode {
    NotAbsolute,
    Unreadable,
    Empty,
    TooMany,
    NotUnicode,
}

#[derive(Debug, Serialize, Type)]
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
            ImageFilesError::NotUnicode(_) => ImageFilesCode::NotUnicode,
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

fn text_of(path: PathBuf) -> Result<String, ImageFilesError> {
    path.into_os_string()
        .into_string()
        .map_err(|name| ImageFilesError::NotUnicode(name.to_string_lossy().into_owned()))
}

fn images_in(folder: &Path) -> Result<Vec<String>, ImageFilesError> {
    let mut found = Vec::new();
    for entry in folder.read_dir().map_err(ImageFilesError::Unreadable)? {
        let entry = entry.map_err(ImageFilesError::Unreadable)?;
        let path = entry.path();
        let kind = entry.file_type().map_err(ImageFilesError::Unreadable)?;
        if is_image(&path) && kind.is_file() {
            if found.len() == MOST_IMAGES {
                return Err(ImageFilesError::TooMany(MOST_IMAGES));
            }
            found.push(text_of(path)?);
        }
    }
    found.sort();
    Ok(found)
}

pub(crate) fn find(raw: &str) -> Result<Vec<String>, ImageFilesError> {
    let path = Path::new(raw);
    if !path.is_absolute() {
        return Err(ImageFilesError::NotAbsolute(raw.to_owned()));
    }
    let metadata = path.metadata().map_err(ImageFilesError::Unreadable)?;
    let found = if metadata.is_dir() {
        images_in(path)?
    } else if is_image(path) {
        vec![raw.to_owned()]
    } else {
        Vec::new()
    };
    if found.is_empty() {
        return Err(ImageFilesError::Empty(raw.to_owned()));
    }
    Ok(found)
}

#[tauri::command(async)]
pub(crate) fn image_files(path: &str) -> Result<Vec<String>, ImageFilesFailure> {
    Ok(find(path)?)
}

#[tauri::command]
pub(crate) async fn pick_avatar_file(
    window: WebviewWindow,
    title: &str,
    kinds: &str,
) -> Result<Option<String>, ImageFilesFailure> {
    let picked = AsyncFileDialog::new()
        .set_parent(&window)
        .set_title(title)
        .add_filter(kinds, &AVATAR_EXTENSIONS)
        .pick_file()
        .await;
    Ok(picked
        .map(|file| text_of(file.path().to_path_buf()))
        .transpose()?)
}

#[cfg(test)]
mod tests {
    #[cfg(target_os = "linux")]
    use std::ffi::OsStr;
    #[cfg(target_os = "linux")]
    use std::os::unix::ffi::OsStrExt;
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
        assert!(find(&folder.to_string_lossy()).is_ok_and(|found| {
            found.is_sorted() && found.iter().all(|path| is_image(Path::new(path)))
        }));
    }

    #[test]
    fn refuses_a_folder_without_images() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
        assert!(matches!(
            find(&folder.to_string_lossy()),
            Err(ImageFilesError::Empty(_))
        ));
    }

    #[test]
    fn refuses_a_file_that_is_not_an_image() {
        let manifest = Path::new(env!("CARGO_MANIFEST_DIR")).join("Cargo.toml");
        assert!(matches!(
            find(&manifest.to_string_lossy()),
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

        fn found(&self) -> Result<Vec<String>, ImageFilesError> {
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
        assert!(
            folder
                .found()
                .is_ok_and(|found| found == [dice.to_string_lossy()])
        );
        Ok(())
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn names_the_file_whose_name_is_not_unicode() -> Result<(), io::Error> {
        let folder = Folder::new("unicode")?;
        fs::write(folder.0.join(OsStr::from_bytes(b"d\xffe.png")), b"")?;
        assert!(matches!(
            folder.found(),
            Err(ImageFilesError::NotUnicode(name)) if name.ends_with("d\u{fffd}e.png")
        ));
        Ok(())
    }

    #[test]
    fn takes_a_thousand_images_and_not_one_more() -> Result<(), io::Error> {
        let folder = Folder::new("many")?;
        for index in 0..1000 {
            fs::write(folder.0.join(format!("{index}.png")), b"")?;
        }
        assert!(folder.found().is_ok_and(|found| found.len() == 1000));
        fs::write(folder.0.join("1000.png"), b"")?;
        assert!(matches!(
            folder.found(),
            Err(ImageFilesError::TooMany(MOST_IMAGES))
        ));
        Ok(())
    }
}
