use std::path::PathBuf;

use rfd::AsyncFileDialog;
use tauri::Window;
use tokio::sync::oneshot;

#[derive(Debug, thiserror::Error)]
#[error("the file picker closed without an answer")]
pub(crate) struct PickerGone;

#[derive(Debug)]
struct Filter {
    name: String,
    patterns: Vec<String>,
}

#[derive(Debug, Default)]
pub(crate) struct FilePicker {
    title: Option<String>,
    filter: Option<Filter>,
    file_name: Option<String>,
}

impl FilePicker {
    pub(crate) fn titled(self, title: &str) -> Self {
        Self {
            title: Some(title.to_owned()),
            ..self
        }
    }

    pub(crate) fn accepting(self, name: &str, extensions: &[&str]) -> Self {
        Self {
            filter: Some(Filter {
                name: name.to_owned(),
                patterns: in_both_cases(extensions),
            }),
            ..self
        }
    }

    pub(crate) fn named(self, file_name: &str) -> Self {
        Self {
            file_name: Some(file_name.to_owned()),
            ..self
        }
    }

    pub(crate) async fn pick_destination(
        self,
        parent: &Window,
    ) -> Result<Option<PathBuf>, PickerGone> {
        let picked = self.open(parent, AsyncFileDialog::save_file).await?;
        Ok(picked.map(PathBuf::from))
    }

    pub(crate) async fn pick_one(self, parent: &Window) -> Result<Option<PathBuf>, PickerGone> {
        let picked = self.open(parent, AsyncFileDialog::pick_file).await?;
        Ok(picked.map(PathBuf::from))
    }

    pub(crate) async fn pick_many(self, parent: &Window) -> Result<Vec<PathBuf>, PickerGone> {
        let picked = self.open(parent, AsyncFileDialog::pick_files).await?;
        Ok(picked
            .unwrap_or_default()
            .into_iter()
            .map(PathBuf::from)
            .collect())
    }

    async fn open<Picking>(
        self,
        parent: &Window,
        show: impl FnOnce(AsyncFileDialog) -> Picking + Send + 'static,
    ) -> Result<Picking::Output, PickerGone>
    where
        Picking: Future + Send + 'static,
    {
        let (opened, picker) = oneshot::channel();
        let owner = parent.clone();
        parent
            .run_on_main_thread(move || {
                opened.send(show(self.dialog(&owner))).unwrap_or_default();
            })
            .map_err(|_closed| PickerGone)?;
        let picking = picker.await.map_err(|_closed| PickerGone)?;
        Ok(picking.await)
    }

    fn dialog(self, parent: &Window) -> AsyncFileDialog {
        let mut dialog = AsyncFileDialog::new().set_parent(parent);
        if let Some(title) = self.title {
            dialog = dialog.set_title(title);
        }
        if let Some(filter) = self.filter {
            dialog = dialog.add_filter(filter.name, &filter.patterns);
        }
        if let Some(file_name) = self.file_name {
            dialog = dialog.set_file_name(file_name);
        }
        dialog
    }
}

fn in_both_cases(extensions: &[&str]) -> Vec<String> {
    extensions
        .iter()
        .flat_map(|extension| [(*extension).to_owned(), extension.to_uppercase()])
        .collect()
}

#[cfg(test)]
mod tests {
    use super::in_both_cases;

    #[test]
    fn a_picker_that_reads_case_still_shows_the_files_of_a_camera() {
        assert_eq!(in_both_cases(&["png", "jpg"]), ["png", "PNG", "jpg", "JPG"]);
    }
}
