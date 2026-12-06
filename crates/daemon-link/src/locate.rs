use std::env;
use std::ffi::OsStr;
use std::path::{Path, PathBuf};

const BINARY: &str = if cfg!(windows) {
    "herrscher.exe"
} else {
    "herrscher"
};

const INSTALL_DIRS: [&str; 2] = ["go/bin", ".local/bin"];

/// Finds the herrscher binary in the absolute directories of `search_path`, then in the directories `go install` and pipx-style installers use under `home`.
pub fn locate_herrscher(search_path: Option<&OsStr>, home: Option<&Path>) -> Option<PathBuf> {
    let listed = search_path
        .into_iter()
        .flat_map(env::split_paths)
        .filter(|dir| dir.is_absolute());
    let usual = home
        .into_iter()
        .flat_map(|home| INSTALL_DIRS.iter().map(move |dir| home.join(dir)));
    listed
        .chain(usual)
        .map(|dir| dir.join(BINARY))
        .find(|candidate| is_runnable(candidate))
}

#[cfg(unix)]
fn is_runnable(candidate: &Path) -> bool {
    use std::os::unix::fs::PermissionsExt;
    candidate
        .metadata()
        .is_ok_and(|meta| meta.is_file() && meta.permissions().mode() & 0o111 != 0)
}

#[cfg(not(unix))]
fn is_runnable(candidate: &Path) -> bool {
    candidate.is_file()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::scratch::Scratch;

    fn install(scratch: &Scratch, dir: &str) -> PathBuf {
        scratch.write(&format!("{dir}/{BINARY}"), "", true)
    }

    #[test]
    fn the_search_path_wins_over_the_usual_directories() {
        let scratch = Scratch::new("path-first");
        let listed = install(&scratch, "bin");
        install(&scratch, "home/go/bin");
        let search_path =
            env::join_paths([scratch.path().join("empty"), scratch.path().join("bin")]).unwrap();
        let found = locate_herrscher(Some(&search_path), Some(&scratch.path().join("home")));
        assert_eq!(found, Some(listed));
    }

    #[test]
    fn falls_back_to_the_go_install_directory() {
        let scratch = Scratch::new("go-bin");
        let installed = install(&scratch, "home/go/bin");
        let found = locate_herrscher(
            Some(scratch.path().join("bin").as_os_str()),
            Some(&scratch.path().join("home")),
        );
        assert_eq!(found, Some(installed));
    }

    #[test]
    fn falls_back_to_the_local_bin_directory() {
        let scratch = Scratch::new("local-bin");
        let installed = install(&scratch, "home/.local/bin");
        let found = locate_herrscher(None, Some(&scratch.path().join("home")));
        assert_eq!(found, Some(installed));
    }

    #[cfg(unix)]
    #[test]
    fn a_file_that_cannot_run_is_passed_over() {
        let scratch = Scratch::new("not-runnable");
        scratch.write(&format!("bin/{BINARY}"), "", false);
        let installed = install(&scratch, "home/go/bin");
        let found = locate_herrscher(
            Some(scratch.path().join("bin").as_os_str()),
            Some(&scratch.path().join("home")),
        );
        assert_eq!(found, Some(installed));
    }

    #[cfg(unix)]
    #[test]
    fn a_relative_search_path_entry_is_ignored() {
        let scratch = Scratch::new("relative");
        install(&scratch, "bin");
        let current = env::current_dir().unwrap();
        let back_to_root: PathBuf = current.components().skip(1).map(|_| "..").collect();
        let relative = back_to_root.join(scratch.path().join("bin").strip_prefix("/").unwrap());
        assert!(relative.join(BINARY).is_file());
        let found = locate_herrscher(Some(relative.as_os_str()), None);
        assert_eq!(found, None);
    }

    #[test]
    fn finds_nothing_when_herrscher_is_not_installed() {
        let scratch = Scratch::new("absent");
        let found = locate_herrscher(None, Some(scratch.path()));
        assert_eq!(found, None);
    }
}
