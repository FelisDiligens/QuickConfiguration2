use std::path::PathBuf;

use anyhow::{Result, anyhow};

use crate::features::stores::downloads::models::{Download, DownloadSource, DownloadStatus};
use crate::utils::fs_util::sha256::sha256_digest;

/// Parses a download id string into a UUID.
pub fn parse_download_id(id: &str) -> Result<uuid::Uuid> {
    uuid::Uuid::parse_str(id).map_err(|e| anyhow!("Invalid download id '{id}': {e}"))
}

/// Creates a new `Download` entry for a downloaded file, deriving the file name from the
/// path and calculating the sha256 digest of the file.
pub fn create_download(
    id: &str,
    file_path: &str,
    source: Option<DownloadSource>,
    mod_key: Option<String>,
) -> Result<Download> {
    let id = parse_download_id(id)?;
    let path = PathBuf::from(file_path);
    let file_name = path
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| anyhow!("Couldn't get file name from path '{file_path}'"))?
        .to_owned();
    let sha256sum = sha256_digest(&path)
        .map_err(|e| anyhow!("Couldn't calculate sha256 digest of '{file_path}': {e}"))?;
    Ok(Download {
        id,
        file_name,
        file_path: file_path.to_owned(),
        sha256sum,
        downloaded_date: chrono::Local::now(),
        status: DownloadStatus::Downloaded,
        source,
        mod_key,
    })
}
