pub mod download;
#[cfg(test)]
mod tests;

pub use download::{DownloadAbort, DownloadProgress, download_with_progress};

use std::path::PathBuf;

use anyhow::anyhow;
use serde::{Deserialize, Serialize};
use specta::Type;
use tap::TapFallible;
use tauri::async_runtime::spawn_blocking;
use tauri::{AppHandle, Emitter};
use tauri_specta::Event;

use crate::commands::errors::{CommandError, CommandResult};
use crate::features::downloads::{create_download, parse_download_id};
use crate::features::stores::downloads::models::{
    Download, DownloadSource, DownloadStatus, Downloads,
};
use crate::features::stores::downloads::{get_downloads, save_downloads};

#[derive(Serialize, Deserialize, Debug, Clone, Type, Event)]
pub struct DownloadsChanged(pub Downloads);
pub const DOWNLOADS_CHANGED_EVENT: &str = "downloads-changed";

fn emit_downloads_changed(app: &AppHandle, downloads: &Downloads) {
    let _ = app
        .emit(DOWNLOADS_CHANGED_EVENT, DownloadsChanged(downloads.clone()))
        .tap_err(|e| log::error!("Couldn't send downloads changed event: {e}"));
}

/// Returns all completed downloads from downloads.json.
#[tauri::command]
#[specta::specta]
#[function_name::named]
pub async fn downloads_get_downloads() -> CommandResult<Downloads> {
    spawn_blocking(|| {
        get_downloads()
            .tap_err(|e| log::error!("Couldn't load downloads: {e}"))
            .map_err(CommandError::from)
    })
    .await
    .tap_err(|e| log::error!("Couldn't join handle in {}: {}", function_name!(), e))
    .map_err(CommandError::from)
    .flatten()
}

/// Adds a completed download to downloads.json and emits a `downloads-changed` event.
/// `mod_key` is the key of the mod this download belongs to, if known.
#[tauri::command]
#[specta::specta]
#[function_name::named]
pub async fn downloads_add_download(
    id: String,
    file_path: String,
    source: Option<DownloadSource>,
    mod_key: Option<String>,
    app: AppHandle,
) -> CommandResult<Download> {
    spawn_blocking(move || {
        let mut downloads = get_downloads()
            .tap_err(|e| log::error!("Couldn't load downloads: {e}"))
            .map_err(CommandError::from)?;
        let download = create_download(&id, &file_path, source, mod_key)
            .tap_err(|e| log::error!("Couldn't create download: {e}"))
            .map_err(CommandError::from)?;
        downloads.add_or_update(download.clone());
        save_downloads(&downloads)
            .tap_err(|e| log::error!("Couldn't save downloads: {e}"))
            .map_err(CommandError::from)?;
        emit_downloads_changed(&app, &downloads);
        Ok(download)
    })
    .await
    .tap_err(|e| log::error!("Couldn't join handle in {}: {}", function_name!(), e))
    .map_err(CommandError::from)
    .flatten()
}

/// Removes all downloads from downloads.json where the file path no longer points
/// to an existing file and emits a `downloads-changed` event.
/// Returns the amount of downloads that were deleted.
#[tauri::command]
#[specta::specta]
#[function_name::named]
pub async fn downloads_cleanup_downloads(app: AppHandle) -> CommandResult<u32> {
    spawn_blocking(move || {
        let downloads = get_downloads()
            .tap_err(|e| log::error!("Couldn't load downloads: {e}"))
            .map_err(CommandError::from)?;
        let before_count = downloads.downloads.len();
        let downloads = Downloads {
            downloads: downloads
                .downloads
                .into_iter()
                .filter(|download| PathBuf::from(download.file_path.to_string()).is_file())
                .collect(),
        };
        let after_count = downloads.downloads.len();
        save_downloads(&downloads)
            .tap_err(|e| log::error!("Couldn't save downloads: {e}"))
            .map_err(CommandError::from)?;
        emit_downloads_changed(&app, &downloads);
        Ok((before_count - after_count).try_into().unwrap_or(0))
    })
    .await
    .tap_err(|e| log::error!("Couldn't join handle in {}: {}", function_name!(), e))
    .map_err(CommandError::from)
    .flatten()
}

/// Sets the status of a download in downloads.json and emits a `downloads-changed` event.
#[tauri::command]
#[specta::specta]
#[function_name::named]
pub async fn downloads_set_download_status(
    id: String,
    status: DownloadStatus,
    app: AppHandle,
) -> CommandResult<()> {
    spawn_blocking(move || {
        let mut downloads = get_downloads()
            .tap_err(|e| log::error!("Couldn't load downloads: {e}"))
            .map_err(CommandError::from)?;
        let id = parse_download_id(&id).map_err(CommandError::from)?;
        let entry = downloads
            .get_mut(&id)
            .ok_or_else(|| anyhow!("No download with id '{id}'"))
            .map_err(CommandError::from)?;
        entry.status = status;
        save_downloads(&downloads)
            .tap_err(|e| log::error!("Couldn't save downloads: {e}"))
            .map_err(CommandError::from)?;
        emit_downloads_changed(&app, &downloads);
        Ok(())
    })
    .await
    .tap_err(|e| log::error!("Couldn't join handle in {}: {}", function_name!(), e))
    .map_err(CommandError::from)
    .flatten()
}

/// Removes a download from downloads.json, optionally deleting the downloaded file as well,
/// and emits a `downloads-changed` event.
#[tauri::command]
#[specta::specta]
#[function_name::named]
pub async fn downloads_delete_download(
    id: String,
    delete_file: bool,
    app: AppHandle,
) -> CommandResult<()> {
    spawn_blocking(move || {
        let mut downloads = get_downloads()
            .tap_err(|e| log::error!("Couldn't load downloads: {e}"))
            .map_err(CommandError::from)?;
        let id = parse_download_id(&id).map_err(CommandError::from)?;
        let removed = downloads
            .remove(&id)
            .ok_or_else(|| anyhow!("No download with id '{id}'"))
            .map_err(CommandError::from)?;
        if delete_file && let Err(e) = std::fs::remove_file(&removed.file_path) {
            if e.kind() == std::io::ErrorKind::NotFound {
                log::warn!(
                    "Downloaded file '{}' was already deleted",
                    removed.file_path
                );
            } else {
                log::error!("Couldn't delete file '{}': {e}", removed.file_path);
                return Err(CommandError::from(anyhow!(
                    "Couldn't delete file '{}': {e}",
                    removed.file_path
                )));
            }
        }
        save_downloads(&downloads)
            .tap_err(|e| log::error!("Couldn't save downloads: {e}"))
            .map_err(CommandError::from)?;
        emit_downloads_changed(&app, &downloads);
        Ok(())
    })
    .await
    .tap_err(|e| log::error!("Couldn't join handle in {}: {}", function_name!(), e))
    .map_err(CommandError::from)
    .flatten()
}
