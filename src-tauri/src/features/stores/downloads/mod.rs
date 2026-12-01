pub mod models;
#[cfg(test)]
pub mod tests;

use std::fs::{self, File};
use std::io::Write;
use std::path::PathBuf;
use std::sync::Mutex;

use anyhow::{Result, anyhow};

use crate::utils::paths::get_downloads_file_path;

use models::Downloads;

static SAVE_DOWNLOADS_MUTEX: Mutex<()> = Mutex::new(());

/// Loads the downloads from downloads.json. Returns an empty `Downloads` if the file doesn't exist yet.
pub fn get_downloads() -> Result<Downloads> {
    let path = get_downloads_file_path().ok_or(anyhow!("Couldn't get downloads file path"))?;
    if !path.exists() {
        Ok(Downloads::new())
    } else {
        let downloads: Downloads = serde_json::from_reader(File::open(path)?)?;
        Ok(downloads)
    }
}

/// Saves the downloads to downloads.json.
pub fn save_downloads(downloads: &Downloads) -> Result<()> {
    let _guard = SAVE_DOWNLOADS_MUTEX.lock().unwrap_or_else(|e| {
        log::error!("Downloads save mutex was poisoned, recovering");
        e.into_inner()
    });
    let path: PathBuf =
        get_downloads_file_path().ok_or(anyhow!("Couldn't get downloads file path"))?;
    fs::create_dir_all(path.parent().ok_or(anyhow!("Couldn't get parent path"))?)?;
    let mut file = File::create(path)?;
    write!(file, "{}", serde_json::to_string_pretty(downloads)?)?;
    Ok(())
}
