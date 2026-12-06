use std::env;
use std::ffi::OsStr;
use std::path::{Path, PathBuf};

const BINARY: &str = if cfg!(windows) {
    "herrscher.exe"
} else {
    "herrscher"
};

const INSTALL_DIRS: [&str; 2] = ["go/bin", ".local/bin"];

/// Finds the herrscher binary in `search_path`, then in the directories `go install` and pipx-style installers use under `home`.
pub fn locate_herrscher(search_path: Option<&OsStr>, home: Option<&Path>) -> Option<PathBuf> {
    let listed = search_path.into_iter().flat_map(env::split_paths);
    let usual = home
        .into_iter()
        .flat_map(|home| INSTALL_DIRS.iter().map(move |dir| home.join(dir)));
    listed
        .chain(usual)
        .map(|dir| dir.join(BINARY))
        .find(|candidate| candidate.is_file())
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::process;

    use super::*;

    struct Scratch(PathBuf);

    impl Scratch {
        fn new(name: &str) -> Self {
            let root = env::temp_dir().join(format!("daemon-link-{name}-{}", process::id()));
            fs::remove_dir_all(&root).unwrap_or_default();
            Self(root)
        }

        fn install(&self, dir: &str) -> PathBuf {
            let dir = self.0.join(dir);
            fs::create_dir_all(&dir).unwrap();
            let binary = dir.join(BINARY);
            fs::write(&binary, b"").unwrap();
            binary
        }
    }

    impl Drop for Scratch {
        fn drop(&mut self) {
            fs::remove_dir_all(&self.0).unwrap_or_default();
        }
    }

    #[test]
    fn the_search_path_wins_over_the_usual_directories() {
        let scratch = Scratch::new("path-first");
        let listed = scratch.install("bin");
        scratch.install("home/go/bin");
        let search_path =
            env::join_paths([scratch.0.join("empty"), scratch.0.join("bin")]).unwrap();
        let found = locate_herrscher(Some(&search_path), Some(&scratch.0.join("home")));
        assert_eq!(found, Some(listed));
    }

    #[test]
    fn falls_back_to_the_go_install_directory() {
        let scratch = Scratch::new("go-bin");
        let installed = scratch.install("home/go/bin");
        let found = locate_herrscher(
            Some(scratch.0.join("bin").as_os_str()),
            Some(&scratch.0.join("home")),
        );
        assert_eq!(found, Some(installed));
    }

    #[test]
    fn finds_nothing_when_herrscher_is_not_installed() {
        let scratch = Scratch::new("absent");
        let found = locate_herrscher(None, Some(&scratch.0));
        assert_eq!(found, None);
    }
}
