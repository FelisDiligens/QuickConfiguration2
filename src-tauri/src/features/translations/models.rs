use serde::{Deserialize, Serialize};
use specta::Type;

/// Meta data and translation keys.
#[derive(Debug, Serialize, Deserialize, Type)]
pub struct Translation {
    pub key: String,
    pub name: String,
    pub author: String,
    pub translation: serde_json::Map<String, serde_json::Value>,
}

impl Translation {
    pub fn new(key: String, json: TranslationJson) -> Self {
        Self {
            key,
            name: json.name,
            author: json.author,
            translation: json.translation,
        }
    }
}

/// Only meta data without the translation keys.
#[derive(Debug, Serialize, Deserialize, Type)]
pub struct TranslationMeta {
    pub key: String,
    pub name: String,
    pub author: String,
}

impl From<Translation> for TranslationMeta {
    fn from(value: Translation) -> Self {
        Self {
            key: value.key,
            name: value.name,
            author: value.author,
        }
    }
}

/// Contents of the JSON file.
///
/// Unknown fields are ignored when deserializing (serde default), so files
/// with additional fields — e.g. a redundant `key` field in files created by
/// older versions — still load. Don't add `deny_unknown_fields` here; see the
/// tests in `tests.rs`.
#[derive(Debug, Serialize, Deserialize, Type)]
pub struct TranslationJson {
    pub name: String,
    pub author: String,
    pub translation: serde_json::Map<String, serde_json::Value>,
}
