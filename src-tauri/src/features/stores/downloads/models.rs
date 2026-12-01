use serde::{Deserialize, Serialize};
use specta::Type;

#[derive(Debug, Serialize, Deserialize, PartialEq, Clone, Type)]
#[serde(rename_all = "camelCase")]
pub struct Downloads {
    pub downloads: Vec<Download>,
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Clone, Type)]
#[serde(rename_all = "camelCase")]
pub struct Download {
    #[specta(type = String)]
    pub id: uuid::Uuid,
    pub file_name: String,
    pub file_path: String,
    #[serde(rename = "sha256sum")]
    #[specta(rename = "sha256sum")]
    pub sha256sum: String,
    #[specta(type = String)] // will be formatted as RFC3339
    pub downloaded_date: chrono::DateTime<chrono::Local>,
    pub status: DownloadStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source: Option<DownloadSource>,
    /// Key of the mod this download belongs to, if it was started from the update-mod flow.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mod_key: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Clone, Type)]
#[serde(rename_all = "camelCase")]
pub struct DownloadSource {
    pub nexus_mods: NexusModsSource,
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Clone, Type)]
#[serde(rename_all = "camelCase")]
#[specta(rename = "DownloadNexusModsSource")]
pub struct NexusModsSource {
    /// Game domain on NexusMods, e.g. "fallout76".
    pub game_domain: String,
    /// The mod's numeric ID on NexusMods, e.g. 1234.
    pub game_scoped_id: u32,
    pub file_id: u32,
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Clone, Type)]
#[serde(rename_all = "lowercase")]
pub enum DownloadStatus {
    Downloaded,
    Installed,
}

impl Downloads {
    pub fn new() -> Self {
        Self {
            downloads: Vec::new(),
        }
    }

    /// Returns the download with the given id, if any.
    pub fn get(&self, id: &uuid::Uuid) -> Option<&Download> {
        self.downloads.iter().find(|d| d.id == *id)
    }

    /// Returns a mutable reference to the download with the given id, if any.
    pub fn get_mut(&mut self, id: &uuid::Uuid) -> Option<&mut Download> {
        self.downloads.iter_mut().find(|d| d.id == *id)
    }

    /// Adds the download, replacing any existing entry with the same id.
    pub fn add_or_update(&mut self, download: Download) {
        match self.get_mut(&download.id) {
            Some(existing) => *existing = download,
            None => self.downloads.push(download),
        }
    }

    /// Removes and returns the download with the given id, if any.
    pub fn remove(&mut self, id: &uuid::Uuid) -> Option<Download> {
        let index = self.downloads.iter().position(|d| d.id == *id)?;
        Some(self.downloads.remove(index))
    }
}

impl Default for Downloads {
    fn default() -> Self {
        Self::new()
    }
}
