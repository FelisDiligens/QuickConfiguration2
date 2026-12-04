#![cfg(test)]

use std::path::Path;
use std::sync::Mutex;

use reqwest::Client;
use tauri::async_runtime;
use tempfile::TempDir;
use tokio::fs;
use wiremock::matchers::method;
use wiremock::{Mock, MockServer, ResponseTemplate};

use super::download::DownloadProgress;
use crate::utils::download::download_file;
use crate::utils::test_utils;

#[tokio::test]
pub async fn test_progress_events_carry_the_download_id() {
    test_utils::setup_stdout_logger();
    let tmp_dir = TempDir::new().unwrap();
    let mock_server = MockServer::start().await;
    let events = Mutex::new(Vec::new());

    let fixture_path = Path::new("tests/fixtures/test.zip");
    let fixture_data = fs::read(fixture_path).await.unwrap();

    Mock::given(method("GET"))
        .respond_with(ResponseTemplate::new(200).set_body_bytes(fixture_data))
        .mount(&mock_server)
        .await;

    let download_id = "7115d44c-e903-440d-93bd-5aaeb7eb551c";
    let (_cancel_tx, mut cancel_rx) = async_runtime::channel::<bool>(size_of::<bool>());
    let result = download_file(
        Client::new().get(mock_server.uri()),
        tmp_dir.path(),
        Some("test.zip"),
        &|progress| {
            events
                .lock()
                .unwrap()
                .push(DownloadProgress::with_id(download_id, progress))
        },
        &mut cancel_rx,
    )
    .await;

    assert!(result.is_ok(), "{}", result.unwrap_err());
    let events = events.into_inner().unwrap();
    assert!(!events.is_empty());
    assert!(
        events.iter().all(|e| e.id == download_id),
        "every progress event must carry the download id"
    );
}
