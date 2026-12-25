use std::collections::HashMap;
use std::env;
use std::ffi::OsStr;
use std::fs::{self, DirBuilder, File, Metadata, OpenOptions};
use std::io::{self, Read};
#[cfg(unix)]
use std::os::unix::fs::{DirBuilderExt, MetadataExt, OpenOptionsExt, PermissionsExt};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use rfd::AsyncFileDialog;
use serde::Serialize;
use specta::Type;
use tauri::async_runtime::spawn_blocking;
use tauri::{Manager, State, Window};
use tokio::sync::oneshot;

const READABLE: [&str; 18] = [
    "png", "jpg", "jpeg", "gif", "webp", "bmp", "pdf", "txt", "md", "markdown", "csv", "tsv",
    "log", "json", "yaml", "yml", "toml", "xml",
];
const MOST_BYTES: u64 = 10 * 1024 * 1024;
const MOST_FILES: usize = 8;
const STAGING_FOLDER: &str = "herrscher-attachments";
const RUN_PREFIX: &str = "desktop-";
const LOCK_FILE: &str = "lock";
const DEAD_RUN_KEPT_FOR: Duration = Duration::from_hours(7 * 24);

#[derive(Debug, thiserror::Error)]
pub(crate) enum AttachmentError {
    #[error("{name}")]
    Unreadable { name: String, source: io::Error },
    #[error("{0}")]
    Unsupported(String),
    #[error("{0}")]
    TooLarge(String),
    #[error("{0}")]
    NotUnicode(String),
    #[error("{name}")]
    NotCopied { name: String, source: io::Error },
    #[error("{0}")]
    TooMany(usize),
    #[error("no private folder to copy files into")]
    NoPrivateFolder(#[source] io::Error),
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
    NotCopied,
    TooMany,
    NoPrivateFolder,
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
            AttachmentError::Unreadable { .. } => AttachmentCode::Unreadable,
            AttachmentError::Unsupported(_) => AttachmentCode::Unsupported,
            AttachmentError::TooLarge(_) => AttachmentCode::TooLarge,
            AttachmentError::NotUnicode(_) => AttachmentCode::NotUnicode,
            AttachmentError::NotCopied { .. } => AttachmentCode::NotCopied,
            AttachmentError::TooMany(_) => AttachmentCode::TooMany,
            AttachmentError::NoPrivateFolder(_) => AttachmentCode::NoPrivateFolder,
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

#[derive(Debug, Default, Serialize, Type)]
pub(crate) struct PickedFiles {
    files: Vec<StagedFile>,
    refusals: Vec<AttachmentFailure>,
}

#[derive(Debug)]
struct KeptCopy {
    slot: PathBuf,
    handed_over: bool,
}

#[derive(Debug)]
struct Run {
    folder: PathBuf,
    lock: File,
}

#[derive(Debug, Default)]
struct Shelf {
    run: Option<Run>,
    slots: u64,
    copies: HashMap<String, KeptCopy>,
}

#[derive(Debug)]
pub(crate) struct Staging {
    root: PathBuf,
    shelf: Mutex<Shelf>,
}

impl Default for Staging {
    fn default() -> Self {
        Self::under(env::temp_dir().join(STAGING_FOLDER))
    }
}

impl Staging {
    fn under(root: PathBuf) -> Self {
        Self {
            root,
            shelf: Mutex::default(),
        }
    }

    fn shelf(&self) -> MutexGuard<'_, Shelf> {
        self.shelf.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn next_slot(&self) -> io::Result<PathBuf> {
        let mut held = self.shelf();
        let run = match held.run.take().filter(|run| run.folder.is_dir()) {
            Some(run) => run,
            None => open_run(&self.root)?,
        };
        let slot = run.folder.join(held.slots.to_string());
        held.slots = held.slots.saturating_add(1);
        held.run = Some(run);
        Ok(slot)
    }

    fn stage(&self, source: &Path) -> Result<StagedFile, AttachmentError> {
        let name = readable_name(source)?;
        let slot = self.next_slot().map_err(AttachmentError::NoPrivateFolder)?;
        let staged = copy_into(&slot, source, name).inspect_err(|_| remove(&slot))?;
        self.shelf().copies.insert(
            staged.path.clone(),
            KeptCopy {
                slot,
                handed_over: false,
            },
        );
        Ok(staged)
    }

    fn stage_all(&self, chosen: &[PathBuf], attached: usize) -> PickedFiles {
        let room = MOST_FILES.saturating_sub(attached);
        let mut picked = PickedFiles::default();
        for source in chosen.iter().take(room) {
            match self.stage(source) {
                Ok(staged) => picked.files.push(staged),
                Err(error) => picked.refusals.push(error.into()),
            }
        }
        if chosen.len() > room {
            picked
                .refusals
                .push(AttachmentError::TooMany(MOST_FILES).into());
        }
        picked
    }

    fn hand_over(&self, paths: &[String]) {
        let mut held = self.shelf();
        for path in paths {
            if let Some(copy) = held.copies.get_mut(path) {
                copy.handed_over = true;
            }
        }
    }

    fn discard(&self, paths: &[String]) {
        let mut held = self.shelf();
        for path in paths {
            if let Some(copy) = held.copies.remove(path) {
                remove(&copy.slot);
            }
        }
    }

    pub(crate) fn close(&self) {
        let mut held = self.shelf();
        for (_, copy) in held.copies.extract_if(|_, copy| !copy.handed_over) {
            remove(&copy.slot);
        }
        if held.copies.is_empty()
            && let Some(run) = held.run.take()
        {
            drop(run.lock);
            remove(&run.folder);
        }
    }

    pub(crate) fn sweep(&self) {
        remove_dead_runs(&self.root, DEAD_RUN_KEPT_FOR).unwrap_or_default();
    }
}

fn remove(folder: &Path) {
    fs::remove_dir_all(folder).unwrap_or_default();
}

fn private_folder(folder: &Path) -> io::Result<()> {
    let mut builder = DirBuilder::new();
    #[cfg(unix)]
    builder.mode(0o700);
    builder.create(folder)
}

fn private_file(path: &Path) -> io::Result<File> {
    let mut options = OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    options.mode(0o600);
    options.open(path)
}

fn not_private() -> io::Error {
    io::Error::from(io::ErrorKind::PermissionDenied)
}

fn closed_to_others(folder: &Metadata) -> bool {
    #[cfg(unix)]
    let writable_by_others = folder.mode() & 0o022 != 0;
    #[cfg(not(unix))]
    let writable_by_others = false;
    folder.is_dir() && !writable_by_others
}

fn same_owner(folder: &Metadata, ours: &Metadata) -> bool {
    #[cfg(unix)]
    let same = folder.uid() == ours.uid();
    #[cfg(not(unix))]
    let same = folder.is_dir() && ours.is_dir();
    same
}

fn gate_of(root: &Path) -> io::Result<File> {
    let mut options = OpenOptions::new();
    options.write(true).create(true).truncate(false);
    #[cfg(unix)]
    options.mode(0o600);
    let gate = options.open(root.join(LOCK_FILE))?;
    gate.lock()?;
    Ok(gate)
}

fn is_unlocked(run: &Path) -> bool {
    match OpenOptions::new().write(true).open(run.join(LOCK_FILE)) {
        Ok(lock) => lock.try_lock().is_ok(),
        Err(error) => error.kind() == io::ErrorKind::NotFound,
    }
}

fn is_our_run(folder: &Path, root: &Metadata) -> bool {
    folder
        .file_name()
        .and_then(OsStr::to_str)
        .is_some_and(|name| name.starts_with(RUN_PREFIX))
        && folder
            .symlink_metadata()
            .is_ok_and(|found| found.is_dir() && same_owner(&found, root))
}

fn is_older_than(folder: &Path, age: Duration) -> bool {
    folder
        .symlink_metadata()
        .and_then(|found| found.modified())
        .is_ok_and(|modified| modified.elapsed().is_ok_and(|elapsed| elapsed > age))
}

fn remove_dead_runs(root: &Path, kept_for: Duration) -> io::Result<()> {
    let found = root.symlink_metadata()?;
    if !closed_to_others(&found) {
        return Err(not_private());
    }
    let _gate = gate_of(root)?;
    for entry in root.read_dir()? {
        let folder = entry?.path();
        if is_our_run(&folder, &found) && is_older_than(&folder, kept_for) && is_unlocked(&folder) {
            remove(&folder);
        }
    }
    Ok(())
}

fn open_run(root: &Path) -> io::Result<Run> {
    match private_folder(root) {
        Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {}
        outcome => outcome?,
    }
    let found = root.symlink_metadata()?;
    if !closed_to_others(&found) {
        return Err(not_private());
    }
    let _gate = gate_of(root)?;
    let mut naming = tempfile::Builder::new();
    naming.prefix(RUN_PREFIX);
    #[cfg(unix)]
    naming.permissions(PermissionsExt::from_mode(0o700));
    let run = naming.tempdir_in(root)?;
    if !same_owner(&found, &run.path().symlink_metadata()?) {
        return Err(not_private());
    }
    let lock = private_file(&run.path().join(LOCK_FILE))?;
    lock.lock()?;
    Ok(Run {
        folder: run.keep(),
        lock,
    })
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

fn readable_name(source: &Path) -> Result<String, AttachmentError> {
    let name = text_of(source.file_name().map_or(source, Path::new))?;
    match source.metadata() {
        Err(error) => Err(AttachmentError::Unreadable {
            name,
            source: error,
        }),
        Ok(metadata) if metadata.is_file() && is_readable(source) => Ok(name),
        Ok(_) => Err(AttachmentError::Unsupported(name)),
    }
}

fn copy_into(slot: &Path, source: &Path, name: String) -> Result<StagedFile, AttachmentError> {
    let original = match File::open(source) {
        Ok(original) => original,
        Err(error) => {
            return Err(AttachmentError::Unreadable {
                name,
                source: error,
            });
        }
    };
    let staged = slot.join(&name);
    let copied = private_folder(slot)
        .and_then(|()| private_file(&staged))
        .and_then(|mut copy| io::copy(&mut original.take(MOST_BYTES.saturating_add(1)), &mut copy));
    match copied {
        Err(error) => Err(AttachmentError::NotCopied {
            name,
            source: error,
        }),
        Ok(bytes) if bytes > MOST_BYTES => Err(AttachmentError::TooLarge(name)),
        Ok(_) => Ok(StagedFile {
            path: text_of(&staged)?,
            name,
        }),
    }
}

#[tauri::command]
pub(crate) async fn attach_files(
    window: Window,
    attached: u8,
) -> Result<PickedFiles, AttachmentFailure> {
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
    let chosen: Vec<PathBuf> = picking
        .await
        .unwrap_or_default()
        .iter()
        .map(|file| file.path().to_owned())
        .collect();
    let copying = spawn_blocking(move || {
        window
            .state::<Staging>()
            .stage_all(&chosen, usize::from(attached))
    });
    Ok(copying
        .await
        .map_err(|_stopped| AttachmentError::PickerGone)?)
}

#[tauri::command(async)]
#[expect(
    clippy::needless_pass_by_value,
    reason = "Tauri hands a command its state and arguments by value"
)]
pub(crate) fn hand_over_files(staging: State<'_, Staging>, paths: Vec<String>) {
    staging.hand_over(&paths);
}

#[tauri::command(async)]
#[expect(
    clippy::needless_pass_by_value,
    reason = "Tauri hands a command its state and arguments by value"
)]
pub(crate) fn discard_files(staging: State<'_, Staging>, paths: Vec<String>) {
    staging.discard(&paths);
}

#[cfg(test)]
mod tests {
    #[cfg(unix)]
    use std::os::unix::fs::{MetadataExt, PermissionsExt, symlink};
    use std::path::{Path, PathBuf};
    use std::time::Duration;
    use std::{env, fs, io, slice};
    #[cfg(unix)]
    use std::{fs::File, time::SystemTime};

    use tempfile::TempDir;

    use super::{
        AttachmentCode, AttachmentError, MOST_BYTES, MOST_FILES, RUN_PREFIX, Staging, copy_into,
        open_run, private_file, remove_dead_runs,
    };

    struct Desk {
        folder: TempDir,
        staging: Staging,
    }

    impl Desk {
        fn new() -> Result<Self, io::Error> {
            let folder = TempDir::new()?;
            let staging = Staging::under(folder.path().join("herrscher-attachments"));
            Ok(Self { folder, staging })
        }

        fn holding(&self, name: &str, bytes: &[u8]) -> Result<PathBuf, io::Error> {
            let path = self.folder.path().join(name);
            fs::write(&path, bytes)?;
            Ok(path)
        }

        fn copy_of_a_dead_launch(&self) -> Result<PathBuf, io::Error> {
            let source = self.holding("notes.md", b"")?;
            let dead = Staging::under(self.staging.root.clone());
            let left = dead.stage(&source).map_err(|error| told(&error))?;
            dead.hand_over(slice::from_ref(&left.path));
            Ok(PathBuf::from(left.path))
        }

        fn runs(&self) -> Result<Vec<PathBuf>, io::Error> {
            folders_in(&self.staging.root)
        }

        fn copies(&self) -> Result<usize, io::Error> {
            let mut found = 0_usize;
            for run in self.runs()? {
                found = found.saturating_add(folders_in(&run)?.len());
            }
            Ok(found)
        }
    }

    fn folders_in(parent: &Path) -> Result<Vec<PathBuf>, io::Error> {
        let mut folders = Vec::new();
        for entry in fs::read_dir(parent)? {
            let path = entry?.path();
            if path.is_dir() {
                folders.push(path);
            }
        }
        Ok(folders)
    }

    fn told(error: &AttachmentError) -> io::Error {
        io::Error::other(error.to_string())
    }

    #[cfg(unix)]
    fn mode(path: &Path) -> Result<u32, io::Error> {
        Ok(fs::symlink_metadata(path)?.mode() & 0o777)
    }

    #[test]
    fn copies_the_file_under_its_own_name() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let source = desk.holding("Relevé.PNG", b"dice")?;
        let staged = desk.staging.stage(&source).map_err(|error| told(&error))?;
        assert_eq!(staged.name, "Relevé.PNG");
        assert_eq!(fs::read(&staged.path)?, b"dice");
        assert_ne!(Path::new(&staged.path), source);
        Ok(())
    }

    #[test]
    fn gives_each_copy_its_own_folder() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let source = desk.holding("notes.md", b"one")?;
        let first = desk.staging.stage(&source).map_err(|error| told(&error))?;
        fs::write(&source, b"two")?;
        let second = desk.staging.stage(&source).map_err(|error| told(&error))?;
        assert_eq!(fs::read(&first.path)?, b"one");
        assert_eq!(fs::read(&second.path)?, b"two");
        Ok(())
    }

    #[cfg(unix)]
    #[test]
    fn keeps_every_folder_and_copy_private() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let source = desk.holding("notes.md", b"")?;
        let staged = desk.staging.stage(&source).map_err(|error| told(&error))?;
        let copy = PathBuf::from(staged.path);
        assert_eq!(mode(&copy)?, 0o600);
        for folder in copy.ancestors().skip(1).take(3) {
            assert_eq!(mode(folder)?, 0o700);
        }
        Ok(())
    }

    #[cfg(unix)]
    #[test]
    fn leaves_the_target_of_a_planted_link_alone() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let source = desk.holding("notes.md", b"attachment")?;
        let precious = desk.holding("precious", b"precious")?;
        let slot = desk.folder.path().join("slot");
        fs::create_dir(&slot)?;
        symlink(&precious, slot.join("notes.md"))?;
        assert!(matches!(
            copy_into(&slot, &source, "notes.md".to_owned()),
            Err(AttachmentError::NotCopied { .. })
        ));
        assert!(matches!(
            private_file(&slot.join("notes.md")),
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists
        ));
        assert_eq!(fs::read(&precious)?, b"precious");
        Ok(())
    }

    #[cfg(unix)]
    #[test]
    fn refuses_a_root_that_is_a_link() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let elsewhere = desk.folder.path().join("elsewhere");
        fs::create_dir(&elsewhere)?;
        fs::set_permissions(&elsewhere, PermissionsExt::from_mode(0o700))?;
        symlink(&elsewhere, &desk.staging.root)?;
        let source = desk.holding("notes.md", b"")?;
        assert!(matches!(
            desk.staging.stage(&source),
            Err(AttachmentError::NoPrivateFolder(_))
        ));
        assert_eq!(fs::read_dir(&elsewhere)?.count(), 0);
        Ok(())
    }

    #[cfg(unix)]
    #[test]
    fn refuses_a_root_others_can_write_in() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        fs::create_dir(&desk.staging.root)?;
        fs::set_permissions(&desk.staging.root, PermissionsExt::from_mode(0o777))?;
        let source = desk.holding("notes.md", b"")?;
        assert!(matches!(
            desk.staging.stage(&source),
            Err(AttachmentError::NoPrivateFolder(_))
        ));
        Ok(())
    }

    #[test]
    fn opens_a_new_folder_at_every_launch() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let first = open_run(&desk.staging.root)?;
        let second = open_run(&desk.staging.root)?;
        assert_ne!(first.folder, second.folder);
        Ok(())
    }

    #[test]
    fn copies_under_the_tree_the_daemon_reads_attachments_from() -> Result<(), io::Error> {
        assert_eq!(
            Staging::default().root,
            env::temp_dir().join("herrscher-attachments")
        );
        let desk = Desk::new()?;
        let source = desk.holding("notes.md", b"dice")?;
        let staged = desk.staging.stage(&source).map_err(|error| told(&error))?;
        let resolved = fs::canonicalize(&staged.path)?;
        assert!(resolved.starts_with(fs::canonicalize(&desk.staging.root)?));
        assert!(fs::symlink_metadata(&resolved)?.is_file());
        Ok(())
    }

    #[test]
    fn refuses_a_type_the_model_cannot_be_handed() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let source = desk.holding("herrscher.bin", b"")?;
        assert!(matches!(
            desk.staging.stage(&source),
            Err(AttachmentError::Unsupported(name)) if name == "herrscher.bin"
        ));
        Ok(())
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn refuses_what_is_not_an_ordinary_file_before_opening_it() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let folder = desk.folder.path().join("folder.log");
        fs::create_dir(&folder)?;
        let device = desk.folder.path().join("zero.log");
        symlink("/dev/zero", &device)?;
        for source in [folder, device] {
            assert!(matches!(
                desk.staging.stage(&source),
                Err(AttachmentError::Unsupported(_))
            ));
        }
        Ok(())
    }

    #[test]
    fn takes_ten_mebibytes_and_not_one_byte_more() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let source = desk.holding("journal.log", b"")?;
        let grow = |bytes| {
            fs::File::options()
                .write(true)
                .open(&source)?
                .set_len(bytes)
        };
        grow(MOST_BYTES)?;
        assert!(matches!(desk.staging.stage(&source), Ok(staged) if staged.name == "journal.log"));
        grow(MOST_BYTES.saturating_add(1))?;
        assert!(matches!(
            desk.staging.stage(&source),
            Err(AttachmentError::TooLarge(_))
        ));
        assert_eq!(desk.copies()?, 1);
        Ok(())
    }

    #[test]
    fn keeps_the_files_it_can_and_names_the_ones_it_cannot() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let chosen = [
            desk.holding("notes.md", b"")?,
            desk.folder.path().join("gone.log"),
            desk.holding("journal.log", b"")?,
        ];
        let picked = desk.staging.stage_all(&chosen, 0);
        let kept: Vec<&str> = picked.files.iter().map(|file| file.name.as_str()).collect();
        assert_eq!(kept, ["notes.md", "journal.log"]);
        assert!(matches!(
            picked.refusals.as_slice(),
            [refusal] if matches!(refusal.code, AttachmentCode::Unreadable) && refusal.detail == "gone.log"
        ));
        assert_eq!(desk.copies()?, 2);
        Ok(())
    }

    #[test]
    fn copies_no_more_than_the_daemon_takes_with_a_message() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let chosen = vec![desk.holding("notes.md", b"")?; 3];
        let full = desk
            .staging
            .stage_all(&chosen, MOST_FILES.saturating_sub(3));
        assert_eq!((full.files.len(), full.refusals.len()), (3, 0));
        let over = desk
            .staging
            .stage_all(&chosen, MOST_FILES.saturating_sub(2));
        assert_eq!(over.files.len(), 2);
        assert!(matches!(
            over.refusals.as_slice(),
            [refusal] if matches!(refusal.code, AttachmentCode::TooMany) && refusal.detail == "8"
        ));
        assert_eq!(desk.copies()?, 5);
        Ok(())
    }

    #[test]
    fn discards_its_own_copies_and_nothing_else() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let source = desk.holding("notes.md", b"")?;
        let kept = desk.staging.stage(&source).map_err(|error| told(&error))?;
        let dropped = desk.staging.stage(&source).map_err(|error| told(&error))?;
        desk.staging
            .discard(&[dropped.path.clone(), source.to_string_lossy().into_owned()]);
        assert!(!Path::new(&dropped.path).exists());
        assert!(Path::new(&kept.path).exists());
        assert!(source.exists());
        Ok(())
    }

    #[test]
    fn leaves_nothing_behind_when_the_app_closes() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let source = desk.holding("notes.md", b"")?;
        desk.staging.stage(&source).map_err(|error| told(&error))?;
        desk.staging.close();
        assert_eq!(desk.runs()?, Vec::<PathBuf>::new());
        Ok(())
    }

    #[test]
    fn leaves_only_the_copies_a_turn_still_reads_when_the_app_closes() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let source = desk.holding("notes.md", b"")?;
        let sent = desk.staging.stage(&source).map_err(|error| told(&error))?;
        let unsent = desk.staging.stage(&source).map_err(|error| told(&error))?;
        desk.staging.hand_over(slice::from_ref(&sent.path));
        desk.staging.close();
        assert!(Path::new(&sent.path).exists());
        assert!(!Path::new(&unsent.path).exists());
        Ok(())
    }

    #[test]
    fn keeps_the_handed_over_copy_of_a_recently_dead_launch() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let copy = desk.copy_of_a_dead_launch()?;
        desk.staging.sweep();
        assert!(copy.exists());
        Ok(())
    }

    #[test]
    fn sweeps_the_folders_of_launches_dead_for_long() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        desk.copy_of_a_dead_launch()?;
        fs::create_dir(desk.staging.root.join(format!("{RUN_PREFIX}unlocked")))?;
        remove_dead_runs(&desk.staging.root, Duration::ZERO)?;
        assert_eq!(desk.runs()?, Vec::<PathBuf>::new());
        Ok(())
    }

    #[test]
    fn keeps_the_old_folder_of_a_living_launch() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let source = desk.holding("notes.md", b"")?;
        let read = desk.staging.stage(&source).map_err(|error| told(&error))?;
        remove_dead_runs(&desk.staging.root, Duration::ZERO)?;
        assert!(Path::new(&read.path).exists());
        Ok(())
    }

    #[cfg(unix)]
    #[test]
    fn keeps_a_dead_folder_dated_in_the_future() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        let copy = desk.copy_of_a_dead_launch()?;
        let later = SystemTime::now()
            .checked_add(Duration::from_hours(1))
            .ok_or(io::ErrorKind::InvalidInput)?;
        for run in desk.runs()? {
            File::open(run)?.set_modified(later)?;
        }
        remove_dead_runs(&desk.staging.root, Duration::ZERO)?;
        assert!(copy.exists());
        Ok(())
    }

    #[cfg(unix)]
    #[test]
    fn sweeps_neither_a_link_nor_a_folder_it_did_not_name() -> Result<(), io::Error> {
        let desk = Desk::new()?;
        drop(open_run(&desk.staging.root)?);
        let elsewhere = desk.folder.path().join("elsewhere");
        let foreign = desk.staging.root.join("herrscher-1");
        for folder in [&elsewhere, &foreign] {
            fs::create_dir(folder)?;
            fs::write(folder.join("notes.md"), b"")?;
        }
        let link = desk.staging.root.join("desktop-link");
        symlink(&elsewhere, &link)?;
        remove_dead_runs(&desk.staging.root, Duration::ZERO)?;
        assert!(elsewhere.join("notes.md").exists());
        assert!(foreign.join("notes.md").exists());
        assert!(link.is_symlink());
        assert_eq!(desk.runs()?.len(), 2);
        Ok(())
    }
}
