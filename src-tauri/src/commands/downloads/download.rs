use camino::Utf8PathBuf;
use serde::{Deserialize, Serialize};
use specta::Type;
use tap::TapFallible;
use tauri::{
    AppHandle, Emitter, Listener,
    async_runtime::{self, spawn},
};
use tauri_specta::Event;
use url::Url;

use crate::commands::errors::CommandResult;
use crate::utils;

#[derive(Serialize, Deserialize, Debug, Clone, Type, Event)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgress {
    /// Unique ID of the download this progress event belongs to.
    pub id: String,
    /// Number of downloaded bytes formatted as a string, because the numbers might get too large for Json/IPC.
    pub downloaded_bytes: String,
    /// Size of downloaded file in number of bytes formatted as a string, because the numbers might get too large for Json/IPC.
    pub total_bytes: String,
    pub percent: f32,
}
const DOWNLOAD_PROGRESS_EVENT: &str = "download-progress";

#[derive(Serialize, Deserialize, Debug, Clone, Type, Event)]
#[serde(rename_all = "camelCase")]
#[specta(rename = "DownloadAbort")]
pub struct DownloadAbort {
    /// Unique ID of the download to abort.
    pub id: String,
}
const DOWNLOAD_ABORT_EVENT: &str = "download-abort";

impl DownloadProgress {
    pub(super) fn with_id(id: &str, progress: utils::download::DownloadProgress) -> Self {
        DownloadProgress {
            id: id.to_owned(),
            downloaded_bytes: progress.downloaded_bytes.to_string(),
            total_bytes: progress.total_bytes.to_string(),
            percent: progress.downloaded_bytes as f32 / progress.total_bytes as f32,
        }
    }
}

/// Downloads a file from `download_url` into `download_folder` and returns the downloaded file path.
///
/// `id` is the unique ID of this download. It is included in every emitted `download-progress`
/// event so the frontend can match progress events to this download.
#[tauri::command]
#[specta::specta]
#[function_name::named]
pub async fn download_with_progress(
    download_url: String,
    download_folder: String,
    id: String,
    app: AppHandle,
) -> CommandResult<String> {
    log::trace!("Called command {}", function_name!());

    // Get the download folder path and create it:
    let download_folder: Utf8PathBuf = download_folder.into();
    tokio::fs::create_dir_all(&download_folder).await?;

    // Parse the download URL:
    let download_url = Url::parse(&download_url)
        .tap_err(|e| log::error!("Couldn't parse url {download_url}: {e}"))?;

    // Cancellation signal: when a "download-abort" event with this download's id is
    // received, send via the cancellation signal:
    let (cancel_tx, mut cancel_rx) = async_runtime::channel::<bool>(size_of::<bool>());
    let abort_id = id.clone();
    let abort_event_listener = app.listen(DOWNLOAD_ABORT_EVENT, move |event| {
        let Ok(abort) = serde_json::from_str::<DownloadAbort>(event.payload()) else {
            return;
        };
        if abort.id != abort_id {
            return;
        }
        let cancel_tx = cancel_tx.clone();
        spawn(async move {
            if let Err(e) = cancel_tx.send(true).await {
                log::warn!("Couldn't send download cancellation signal: {e}");
            }
        });
    });

    // Download file:
    log::trace!("Downloading from {download_url} to {download_folder}");
    let result = utils::download::download_file(
        reqwest::Client::new().get(download_url),
        &download_folder,
        None,
        &|progress| {
            let _ = app
                .emit(
                    DOWNLOAD_PROGRESS_EVENT,
                    DownloadProgress::with_id(&id, progress),
                )
                .tap_err(|e| log::error!("Couldn't send progress event: {e}"));
        },
        &mut cancel_rx,
    )
    .await;

    // Cleaning up event listener:
    app.unlisten(abort_event_listener);

    let file_path = result.tap_err(|e| log::error!("Couldn't download file: {e}"))?;
    Ok(file_path.to_string_lossy().to_string())
}
