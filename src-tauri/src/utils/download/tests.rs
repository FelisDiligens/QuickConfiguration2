#![cfg(test)]

use std::path::Path;
use std::time::Duration;

use reqwest::Client;
use tauri::async_runtime;
use tempfile::TempDir;
use tokio::fs;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;
use wiremock::matchers::method;
use wiremock::{Mock, MockServer, ResponseTemplate};

use crate::utils::test_utils;

use super::{DownloadError, download_file};

#[tokio::test]
pub async fn test_download_file_with_given_filename() {
    test_utils::setup_stdout_logger();
    let tmp_dir = TempDir::new().unwrap();
    let mock_server = MockServer::start().await;
    let messages = std::sync::Mutex::new(Vec::new());

    let fixture_path = Path::new("tests/fixtures/test.zip");
    let fixture_data = fs::read(fixture_path).await.unwrap();
    let fixture_len = fixture_data.len() as u64;

    Mock::given(method("GET"))
        .respond_with(ResponseTemplate::new(200).set_body_bytes(fixture_data.clone()))
        .mount(&mock_server)
        .await;

    let client = Client::new();
    let url = mock_server.uri();
    let request = client.get(url);

    let expected_download_path = tmp_dir.path().join("test.zip");

    let (_cancel_tx, mut cancel_rx) = async_runtime::channel::<bool>(size_of::<bool>());
    let result = download_file(
        request,
        tmp_dir.path(),
        Some("test.zip"),
        &|progress| messages.lock().unwrap().push(progress),
        &mut cancel_rx,
    )
    .await;

    assert!(result.is_ok(), "{}", result.unwrap_err());
    let download_path = result.unwrap();
    assert_eq!(download_path, expected_download_path);

    let downloaded_data = fs::read(&download_path).await.unwrap();
    assert_eq!(downloaded_data, fixture_data);
    assert_eq!(downloaded_data.len() as u64, fixture_len);

    let messages = messages.into_inner().unwrap();

    let first_progress = messages.first().unwrap();
    assert_eq!(first_progress.downloaded_bytes, 0);
    assert_eq!(first_progress.total_bytes, fixture_len);

    let last_progress = messages.last().unwrap();
    assert_eq!(last_progress.downloaded_bytes, fixture_len);
    assert_eq!(last_progress.total_bytes, fixture_len);
}

#[tokio::test]
pub async fn test_download_file_with_filename_from_url() {
    test_utils::setup_stdout_logger();
    let tmp_dir = TempDir::new().unwrap();
    let mock_server = MockServer::start().await;
    let messages = std::sync::Mutex::new(Vec::new());

    let fixture_path = Path::new("tests/fixtures/test.zip");
    let fixture_data = fs::read(fixture_path).await.unwrap();
    let fixture_len = fixture_data.len() as u64;

    Mock::given(method("GET"))
        .and(wiremock::matchers::path("/test-from-url.zip"))
        .respond_with(ResponseTemplate::new(200).set_body_bytes(fixture_data.clone()))
        .mount(&mock_server)
        .await;

    let client = Client::new();
    let url = mock_server.uri() + "/test-from-url.zip";
    let request = client.get(url);

    let expected_download_path = tmp_dir.path().join("test-from-url.zip");

    let (_cancel_tx, mut cancel_rx) = async_runtime::channel::<bool>(size_of::<bool>());
    let result = download_file(
        request,
        tmp_dir.path(),
        None,
        &|progress| messages.lock().unwrap().push(progress),
        &mut cancel_rx,
    )
    .await;

    assert!(result.is_ok(), "{}", result.unwrap_err());
    let download_path = result.unwrap();
    assert_eq!(download_path, expected_download_path);

    let downloaded_data = fs::read(&download_path).await.unwrap();
    assert_eq!(downloaded_data, fixture_data);
    assert_eq!(downloaded_data.len() as u64, fixture_len);

    let messages = messages.into_inner().unwrap();

    let first_progress = messages.first().unwrap();
    assert_eq!(first_progress.downloaded_bytes, 0);
    assert_eq!(first_progress.total_bytes, fixture_len);

    let last_progress = messages.last().unwrap();
    assert_eq!(last_progress.downloaded_bytes, fixture_len);
    assert_eq!(last_progress.total_bytes, fixture_len);
}

#[tokio::test]
pub async fn test_download_file_with_filename_from_content_disposition() {
    test_utils::setup_stdout_logger();
    let tmp_dir = TempDir::new().unwrap();
    let mock_server = MockServer::start().await;
    let messages = std::sync::Mutex::new(Vec::new());

    let fixture_path = Path::new("tests/fixtures/test.zip");
    let fixture_data = fs::read(fixture_path).await.unwrap();
    let fixture_len = fixture_data.len() as u64;

    Mock::given(method("GET"))
        .and(wiremock::matchers::path("/test-from-url.zip"))
        .respond_with(
            ResponseTemplate::new(200)
                .set_body_bytes(fixture_data.clone())
                .insert_header(
                    "Content-Disposition",
                    "attachment; filename=\"test-from-header.zip\"",
                ),
        )
        .mount(&mock_server)
        .await;

    let client = Client::new();
    let url = mock_server.uri() + "/test-from-url.zip";
    let request = client.get(url);

    let expected_download_path = tmp_dir.path().join("test-from-header.zip");

    let (_cancel_tx, mut cancel_rx) = async_runtime::channel::<bool>(size_of::<bool>());
    let result = download_file(
        request,
        tmp_dir.path(),
        None,
        &|progress| messages.lock().unwrap().push(progress),
        &mut cancel_rx,
    )
    .await;

    assert!(result.is_ok(), "{}", result.unwrap_err());
    let download_path = result.unwrap();
    assert_eq!(download_path, expected_download_path);

    let downloaded_data = fs::read(&download_path).await.unwrap();
    assert_eq!(downloaded_data, fixture_data);
    assert_eq!(downloaded_data.len() as u64, fixture_len);

    let messages = messages.into_inner().unwrap();

    let first_progress = messages.first().unwrap();
    assert_eq!(first_progress.downloaded_bytes, 0);
    assert_eq!(first_progress.total_bytes, fixture_len);

    let last_progress = messages.last().unwrap();
    assert_eq!(last_progress.downloaded_bytes, fixture_len);
    assert_eq!(last_progress.total_bytes, fixture_len);
}

#[tokio::test]
pub async fn test_download_file_canceled() {
    test_utils::setup_stdout_logger();
    let tmp_dir = TempDir::new().unwrap();

    // Raw HTTP server that sends the headers and one chunk, but never completes the body:
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let port = listener.local_addr().unwrap().port();
    let server = tokio::spawn(async move {
        let (mut socket, _) = listener.accept().await.unwrap();
        let mut buf = [0u8; 1024];
        let _ = socket.read(&mut buf).await;
        let total_bytes = 10 * 1024 * 1024u64;
        let headers = format!(
            "HTTP/1.1 200 OK\r\nContent-Length: {total_bytes}\r\nContent-Type: application/octet-stream\r\n\r\n"
        );
        socket.write_all(headers.as_bytes()).await.unwrap();
        socket.write_all(&[0u8; 1024]).await.unwrap();
        tokio::time::sleep(Duration::from_secs(30)).await;
    });

    let (cancel_tx, mut cancel_rx) = async_runtime::channel::<bool>(size_of::<bool>());
    let (progress_tx, mut progress_rx) = async_runtime::channel::<u64>(size_of::<u64>());

    let on_progress = |progress: super::DownloadProgress| {
        let _ = progress_tx.try_send(progress.downloaded_bytes);
    };
    let download = download_file(
        Client::new().get(format!("http://127.0.0.1:{port}/slow.zip")),
        tmp_dir.path(),
        Some("slow.zip"),
        &on_progress,
        &mut cancel_rx,
    );
    let cancel = async move {
        // Wait for the first progress event, then cancel the download:
        progress_rx.recv().await.unwrap();
        cancel_tx.send(true).await.unwrap();
    };

    let (result, _) = tokio::join!(download, cancel);
    server.abort();

    assert!(
        matches!(result, Err(DownloadError::Canceled)),
        "expected DownloadError::Canceled, got {result:?}"
    );
    assert!(
        !tmp_dir.path().join("slow.zip").exists(),
        "partial file must be deleted after cancellation"
    );
}
