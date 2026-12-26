#![cfg(test)]

use super::models::{Translation, TranslationJson};
use indoc::indoc;

/// Translation files may contain additional fields, e.g. a redundant "key"
/// field in files created by older versions that serialized the full
/// `Translation` struct. Those files must still load.
#[test]
fn translation_json_loads_with_additional_fields() {
    let test_str = indoc! {r#"
        {
          "key": "de",
          "name": "Deutsch",
          "author": "Author",
          "someOtherField": true,
          "translation": {
            "common": {
              "yes": "Ja"
            }
          }
        }
    "#};

    // This is the same deserialization that `load_translation` performs:
    let json =
        serde_json::from_str::<TranslationJson>(test_str).expect("translation file must load");
    assert_eq!(json.name, "Deutsch");
    assert_eq!(json.author, "Author");
    assert_eq!(
        json.translation
            .get("common")
            .and_then(|common| common.get("yes"))
            .and_then(|yes| yes.as_str()),
        Some("Ja")
    );

    let translation = Translation::new("de".to_string(), json);
    assert_eq!(translation.key, "de");
    assert_eq!(translation.name, "Deutsch");
}

/// Files saved by older versions contain the serialized `Translation` struct
/// (with the redundant "key" field). Serializing a `Translation` and loading
/// it back as `TranslationJson` must succeed.
#[test]
fn translation_json_loads_old_save_format() {
    let old_file_contents = serde_json::to_string(&Translation {
        key: "de".to_string(),
        name: "Deutsch".to_string(),
        author: "Author".to_string(),
        translation: serde_json::Map::from_iter([(
            "common".to_string(),
            serde_json::json!({ "yes": "Ja" }),
        )]),
    })
    .expect("serialization must succeed");

    let json = serde_json::from_str::<TranslationJson>(&old_file_contents)
        .expect("old translation file must load");
    assert_eq!(json.name, "Deutsch");
    assert_eq!(
        json.translation
            .get("common")
            .and_then(|common| common.get("yes"))
            .and_then(|yes| yes.as_str()),
        Some("Ja")
    );
}

/// Additional string keys inside the translation map (keys that don't exist
/// in the English translation) must be preserved when loading.
#[test]
fn translation_json_preserves_additional_string_keys() {
    let test_str = indoc! {r#"
        {
          "name": "Deutsch",
          "author": "Author",
          "translation": {
            "common": {
              "yes": "Ja"
            },
            "someExtraSection": {
              "someExtraKey": "Extra"
            }
          }
        }
    "#};

    let json =
        serde_json::from_str::<TranslationJson>(test_str).expect("translation file must load");
    assert_eq!(
        json.translation
            .get("someExtraSection")
            .and_then(|section| section.get("someExtraKey"))
            .and_then(|key| key.as_str()),
        Some("Extra")
    );
}
