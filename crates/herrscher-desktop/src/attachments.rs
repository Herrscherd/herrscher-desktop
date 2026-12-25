use std::fs::{DirBuilder, File, OpenOptions};
use std::io::{self, Read};
#[cfg(unix)]
use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::{env, process};

use rfd::{AsyncFileDialog, FileHandle};
use serde::Serialize;
use specta::Type;
use tauri::Window;
use tokio::sync::oneshot;

const READABLE: [&str; 18] = [
    "png", "jpg", "jpeg", "gif", "webp", "bmp", "pdf", "txt", "md", "markdown", "csv", "tsv",
    "log", "json", "yaml", "yml", "toml", "xml",
];
const MOST_BYTES: u64 = 10 * 1024 * 1024;
const STAGING_FOLDER: &str = "herrscher-attachments";
const OWN_FOLDER: &str = "desktop";

#[derive(Debug, thiserror::Error)]
pub(crate) enum AttachmentError {
    #[error("{0}")]
    Unreadable(#[source] io::Error),
    #[error("{0}")]
    Unsupported(String),
    #[error("{0}")]
    TooLarge(String),
    #[error("{0}")]
    NotUnicode(String),
    #[error("the file picker closed without an answer")]
    PickerGone,
}

#[derive(Debug, Serialize, Type)]
#[serde(rename_all = "snake_case")]
pub(crate) enum AttachmentCode {
    Unreadable,
    Unsupported,
    TooLarge,
    NotUnicode,
    PickerGone,
}

#[derive(Debug, Serialize, Type)]
pub(crate) struct AttachmentFailure {
    code: AttachmentCode,
    detail: String,
}

impl From<AttachmentError> for AttachmentFailure {
    fn from(error: AttachmentError) -> Self {
        let code = match error {
            AttachmentError::Unreadable(_) => AttachmentCode::Unreadable,
            AttachmentError::Unsupported(_) => AttachmentCode::Unsupported,
            AttachmentError::TooLarge(_) => AttachmentCode::TooLarge,
            AttachmentError::NotUnicode(_) => AttachmentCode::NotUnicode,
            AttachmentError::PickerGone => AttachmentCode::PickerGone,
        };
        Self {
            code,
            detail: error.to_string(),
        }
    }
}

#[derive(Debug, Serialize, Type, PartialEq, Eq)]
pub(crate) struct StagedFile {
    name: String,
    path: String,
}

static STAGED: AtomicU64 = AtomicU64::new(0);

fn staging_folder() -> PathBuf {
    let count = STAGED.fetch_add(1, Ordering::Relaxed);
    env::temp_dir()
        .join(STAGING_FOLDER)
        .join(OWN_FOLDER)
        .join(format!("{}-{count}", process::id()))
}

fn private_folder(folder: &Path) -> io::Result<()> {
    let mut builder = DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    builder.mode(0o700);
    builder.create(folder)
}

fn private_file(path: &Path) -> io::Result<File> {
    let mut options = OpenOptions::new();
    options.write(true).create(true).truncate(true);
    #[cfg(unix)]
    options.mode(0o600);
    options.open(path)
}

fn is_readable(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| {
            READABLE
                .iter()
                .any(|known| extension.eq_ignore_ascii_case(known))
        })
}

fn text_of(path: &Path) -> Result<String, AttachmentError> {
    path.to_str()
        .map(str::to_owned)
        .ok_or_else(|| AttachmentError::NotUnicode(path.to_string_lossy().into_owned()))
}

fn stage(source: &Path, folder: &Path) -> Result<StagedFile, AttachmentError> {
    let name = text_of(source.file_name().map_or(source, Path::new))?;
    if !is_readable(source) {
        return Err(AttachmentError::Unsupported(name));
    }
    let original = File::open(source).map_err(AttachmentError::Unreadable)?;
    let size = original
        .metadata()
        .map_err(AttachmentError::Unreadable)?
        .len();
    if size > MOST_BYTES {
        return Err(AttachmentError::TooLarge(name));
    }
    private_folder(folder).map_err(AttachmentError::Unreadable)?;
    let staged = folder.join(&name);
    let mut copy = private_file(&staged).map_err(AttachmentError::Unreadable)?;
    io::copy(&mut original.take(MOST_BYTES), &mut copy).map_err(AttachmentError::Unreadable)?;
    Ok(StagedFile {
        path: text_of(&staged)?,
        name,
    })
}

fn stage_all(chosen: &[FileHandle]) -> Result<Vec<StagedFile>, AttachmentError> {
    chosen
        .iter()
        .map(|file| stage(file.path(), &staging_folder()))
        .collect()
}

#[tauri::command]
pub(crate) async fn attach_files(window: Window) -> Result<Vec<StagedFile>, AttachmentFailure> {
    let (opened, picker) = oneshot::channel();
    let parent = window.clone();
    window
        .run_on_main_thread(move || {
            let picking = AsyncFileDialog::new()
                .set_parent(&parent)
                .add_filter("", &READABLE)
                .pick_files();
            opened.send(picking).unwrap_or_default();
        })
        .map_err(|_closed| AttachmentError::PickerGone)?;
    let picking = picker
        .await
        .map_err(|_closed| AttachmentError::PickerGone)?;
    Ok(stage_all(&picking.await.unwrap_or_default())?)
}

#[cfg(test)]
mod tests {
    use std::path::{Path, PathBuf};
    use std::{env, fs, io, process};

    use super::{AttachmentError, MOST_BYTES, stage, staging_folder};

    struct Folder(PathBuf);

    impl Folder {
        fn new(name: &str) -> Result<Self, io::Error> {
            let root = env::temp_dir().join(format!("attachments-{name}-{}", process::id()));
            fs::create_dir_all(&root)?;
            Ok(Self(root))
        }

        fn holding(&self, name: &str, bytes: &[u8]) -> Result<PathBuf, io::Error> {
            let path = self.0.join(name);
            fs::write(&path, bytes)?;
            Ok(path)
        }
    }

    impl Drop for Folder {
        fn drop(&mut self) {
            fs::remove_dir_all(&self.0).unwrap_or_default();
        }
    }

    #[test]
    fn copies_the_file_under_its_own_name() -> Result<(), io::Error> {
        let folder = Folder::new("copy")?;
        let source = folder.holding("Relevé.PNG", b"dice")?;
        let staged = stage(&source, &folder.0.join("staged"))
            .map_err(|error| io::Error::other(error.to_string()))?;
        assert_eq!(staged.name, "Relevé.PNG");
        assert_eq!(fs::read(&staged.path)?, b"dice");
        assert_ne!(Path::new(&staged.path), source);
        Ok(())
    }

    #[cfg(unix)]
    #[test]
    fn keeps_the_copy_private() -> Result<(), io::Error> {
        use std::os::unix::fs::PermissionsExt;

        let folder = Folder::new("private")?;
        let source = folder.holding("notes.md", b"")?;
        let staging = folder.0.join("staged");
        let staged =
            stage(&source, &staging).map_err(|error| io::Error::other(error.to_string()))?;
        assert_eq!(fs::metadata(&staging)?.permissions().mode() & 0o777, 0o700);
        assert_eq!(
            fs::metadata(&staged.path)?.permissions().mode() & 0o777,
            0o600
        );
        Ok(())
    }

    #[test]
    fn refuses_a_type_the_model_cannot_be_handed() -> Result<(), io::Error> {
        let folder = Folder::new("type")?;
        let source = folder.holding("herrscher.bin", b"")?;
        assert!(matches!(
            stage(&source, &folder.0.join("staged")),
            Err(AttachmentError::Unsupported(name)) if name == "herrscher.bin"
        ));
        Ok(())
    }

    #[test]
    fn takes_ten_mebibytes_and_not_one_byte_more() -> Result<(), io::Error> {
        let folder = Folder::new("size")?;
        let source = folder.holding("journal.log", b"")?;
        let staging = folder.0.join("staged");
        fs::File::options()
            .write(true)
            .open(&source)?
            .set_len(MOST_BYTES)?;
        assert!(matches!(stage(&source, &staging), Ok(staged) if staged.name == "journal.log"));
        fs::File::options()
            .write(true)
            .open(&source)?
            .set_len(MOST_BYTES.saturating_add(1))?;
        assert!(matches!(
            stage(&source, &staging),
            Err(AttachmentError::TooLarge(_))
        ));
        Ok(())
    }

    #[test]
    fn stages_where_the_daemon_accepts_files_and_never_twice_in_one_folder() {
        let first = staging_folder();
        assert!(first.starts_with(env::temp_dir().join("herrscher-attachments")));
        assert_ne!(first, staging_folder());
    }
}
