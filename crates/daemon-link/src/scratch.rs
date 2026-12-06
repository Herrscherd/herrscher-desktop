use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process;

pub(crate) struct Scratch(PathBuf);

impl Scratch {
    pub(crate) fn new(name: &str) -> Self {
        let root = env::temp_dir().join(format!("daemon-link-{name}-{}", process::id()));
        fs::remove_dir_all(&root).unwrap_or_default();
        fs::create_dir_all(&root).unwrap();
        Self(root)
    }

    pub(crate) fn path(&self) -> &Path {
        &self.0
    }

    pub(crate) fn write(&self, relative: &str, content: &str, executable: bool) -> PathBuf {
        let file = self.0.join(relative);
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        if executable {
            write_executable(&file, content);
        } else {
            fs::write(&file, content).unwrap();
        }
        file
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        fs::remove_dir_all(&self.0).unwrap_or_default();
    }
}

#[cfg(unix)]
fn write_executable(file: &Path, content: &str) {
    let written = process::Command::new("sh")
        .args([
            "-c",
            "printf '%s' \"$2\" > \"$1\" && chmod 755 \"$1\"",
            "sh",
        ])
        .arg(file)
        .arg(content)
        .status()
        .unwrap();
    assert!(written.success());
}

#[cfg(not(unix))]
fn write_executable(file: &Path, content: &str) {
    fs::write(file, content).unwrap();
}
