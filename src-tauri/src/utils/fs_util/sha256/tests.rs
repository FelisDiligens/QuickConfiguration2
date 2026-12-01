#![cfg(test)]

use std::fs;
use std::path::Path;

use tempfile::TempDir;

use super::sha256_digest;
use crate::utils::test_utils;

#[test]
fn test_sha256_digest_of_fixtures() {
    test_utils::setup_stdout_logger();
    let cases = [
        (
            "tests/fixtures/test.txt",
            "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
        ),
        (
            "tests/fixtures/test.zip",
            "39113807672d8f0159c5fcf92ed8f419260115c06891fe66c99c85a94084af8f",
        ),
        (
            "tests/fixtures/pixel.jpg",
            "b2dc51b83f84e3fb0faa893ae67e67bf351c29ab15e165975e8ecc11f49c6426",
        ),
        (
            "tests/fixtures/pixel.png",
            "25e2a30ff93e1da4268936ff74cfe897df8acf6e7037e5aa7acd642bfef1d4c9",
        ),
        (
            "tests/fixtures/pixel.dds",
            "49579dfd386ff567d9abf16a8b95d899cd39b363441adce4085bdfbce0b2edc0",
        ),
    ];
    for (path, expected) in cases {
        let digest = sha256_digest(Path::new(path)).unwrap();
        assert_eq!(digest, expected, "digest mismatch for {path}");
    }
}

#[test]
fn test_sha256_digest_of_empty_file() {
    test_utils::setup_stdout_logger();
    let tmp_dir = TempDir::new().unwrap();
    let file_path = tmp_dir.path().join("empty.bin");
    fs::write(&file_path, b"").unwrap();
    let digest = sha256_digest(&file_path).unwrap();
    assert_eq!(
        digest,
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
}

#[test]
fn test_sha256_digest_of_large_file_streams_in_chunks() {
    test_utils::setup_stdout_logger();
    let tmp_dir = TempDir::new().unwrap();
    let file_path = tmp_dir.path().join("large.bin");
    let pattern = b"f76qc2";
    let total_bytes = 2 * 1024 * 1024;
    let mut data = Vec::with_capacity(total_bytes);
    while data.len() < total_bytes {
        let remaining = total_bytes - data.len();
        data.extend_from_slice(&pattern[..pattern.len().min(remaining)]);
    }
    fs::write(&file_path, &data).unwrap();
    assert_eq!(data.len(), total_bytes);
    let digest = sha256_digest(&file_path).unwrap();
    assert_eq!(
        digest,
        "97c386b9f6b72b296d5e2d0968c94797486c7c283884773e3abb6c472efc1e3e"
    );
}

#[test]
fn test_sha256_digest_of_missing_file_errors() {
    test_utils::setup_stdout_logger();
    let result = sha256_digest(Path::new("tests/fixtures/does-not-exist.bin"));
    assert!(result.is_err());
}
