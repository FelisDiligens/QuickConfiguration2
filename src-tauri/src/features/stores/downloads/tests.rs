#![cfg(test)]

use indoc::indoc;

use super::models::{Download, DownloadSource, DownloadStatus, Downloads, NexusModsSource};

fn test_downloads() -> Downloads {
    Downloads {
        downloads: vec![Download {
            id: uuid::Uuid::parse_str("7115d44c-e903-440d-93bd-5aaeb7eb551c").unwrap(),
            file_name: "HDTextures.7z".to_string(),
            file_path: r"C:\Users\JohnDoe\Downloads\HDTextures.7z".to_string(),
            sha256sum: "aec075c24f0605939d3f34e110e6ae087687e1580dd11356c10be308a212078a"
                .to_string(),
            downloaded_date: chrono::DateTime::parse_from_rfc3339("2026-11-30T19:20:51+02:00")
                .unwrap()
                .with_timezone(&chrono::Local),
            status: DownloadStatus::Downloaded,
            source: Some(DownloadSource {
                nexus_mods: NexusModsSource {
                    game_domain: "fallout76".to_string(),
                    game_scoped_id: 42,
                    file_id: 123,
                },
            }),
            mod_key: Some("mod-key-1".to_string()),
        }],
    }
}

#[test]
fn test_downloads_deserialize_from_json() {
    let json = indoc! {r#"
        {
          "downloads": [
            {
              "id": "7115d44c-e903-440d-93bd-5aaeb7eb551c",
              "fileName": "HDTextures.7z",
              "filePath": "C:\\Users\\JohnDoe\\Downloads\\HDTextures.7z",
              "sha256sum": "aec075c24f0605939d3f34e110e6ae087687e1580dd11356c10be308a212078a",
              "downloadedDate": "2026-11-30T19:20:51+02:00",
              "status": "downloaded",
              "source": {
                "nexusMods": {
                  "gameDomain": "fallout76",
                  "gameScopedId": 42,
                  "fileId": 123
                }
              },
              "modKey": "mod-key-1"
            }
          ]
        }
    "#};

    let downloads: Downloads = serde_json::from_str(json).unwrap();
    assert_eq!(downloads, test_downloads());

    let download = &downloads.downloads[0];
    assert_eq!(
        download.id,
        uuid::Uuid::parse_str("7115d44c-e903-440d-93bd-5aaeb7eb551c").unwrap()
    );
    assert_eq!(download.status, DownloadStatus::Downloaded);
    let source = download.source.as_ref().unwrap();
    assert_eq!(source.nexus_mods.game_domain, "fallout76");
    assert_eq!(source.nexus_mods.game_scoped_id, 42);
    assert_eq!(source.nexus_mods.file_id, 123);
}

#[test]
fn test_downloads_serialize_deserialize_roundtrip() {
    let downloads = test_downloads();

    let serialized = serde_json::to_string(&downloads).unwrap();
    assert!(serialized.contains(r#""id":"7115d44c-e903-440d-93bd-5aaeb7eb551c""#));
    assert!(serialized.contains(r#""fileName":"HDTextures.7z""#));
    assert!(serialized.contains(r#""sha256sum":"#));
    assert!(serialized.contains(r#""status":"downloaded""#));
    assert!(
        serialized
            .contains(r#""nexusMods":{"gameDomain":"fallout76","gameScopedId":42,"fileId":123}"#)
    );
    assert!(serialized.contains(r#""modKey":"mod-key-1""#));

    let reparsed: Downloads = serde_json::from_str(&serialized).unwrap();
    assert_eq!(reparsed, downloads);
    assert_eq!(reparsed.downloads[0].id, downloads.downloads[0].id);
}

#[test]
fn test_downloads_serialize_omits_missing_source_and_mod_key() {
    let mut downloads = test_downloads();
    downloads.downloads[0].source = None;
    downloads.downloads[0].mod_key = None;

    let serialized = serde_json::to_string(&downloads).unwrap();
    assert!(!serialized.contains("source"));
    assert!(!serialized.contains("modKey"));

    let reparsed: Downloads = serde_json::from_str(&serialized).unwrap();
    assert_eq!(reparsed, downloads);
    assert_eq!(reparsed.downloads[0].source, None);
    assert_eq!(reparsed.downloads[0].mod_key, None);
}
