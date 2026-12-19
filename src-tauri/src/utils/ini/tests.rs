#![cfg(test)]

use indoc::indoc;
use ini::Ini;

use crate::utils::ini::{
    IniAccessors, IniReadOptions, IniWriteOptions, LineSeparator, ini_from_string, ini_to_string,
};

#[test]
fn getting_i32() {
    let mut conf = Ini::new();
    conf.with_section(Some("Test")).set("iTest1", "42");
    conf.with_section(Some("Test")).set("iTest2", "42.0");
    conf.with_section(Some("Test")).set("iTest3", "33.99");
    conf.with_section(Some("Test")).set("iTest4", "-42");
    conf.with_section(Some("Test")).set("iTest5", "");

    assert_eq!(
        conf.i32(Some("Test"), "iTest1"),
        Some(42),
        "Expected integer number to be parsed",
    );
    assert_eq!(
        conf.i32(Some("Test"), "iTest2"),
        Some(42),
        "Expected floating point number to be parsed",
    );
    assert_eq!(
        conf.i32(Some("Test"), "iTest3"),
        Some(33),
        "Expected floating point number to be rounded down",
    );
    assert_eq!(
        conf.i32(Some("Test"), "iTest4"),
        Some(-42),
        "Expected negative integer number to be parsed",
    );
    assert_eq!(
        conf.i32(Some("Test"), "iTest5"),
        Some(0),
        "Expected empty string to be parsed to zero",
    );
}

#[test]
fn setting_i32() {
    let mut conf = Ini::new();
    conf.set_i32(Some("Test"), "iTest1", 42);
    conf.set_i32(Some("Test"), "iTest2", -42);
    assert_eq!(conf.get_from(Some("Test"), "iTest1"), Some("42"));
    assert_eq!(conf.get_from(Some("Test"), "iTest2"), Some("-42"));
}

#[test]
fn getting_f32() {
    let mut conf = Ini::new();
    conf.with_section(Some("Test")).set("fTest1", "42");
    conf.with_section(Some("Test")).set("fTest2", "42.5");
    conf.with_section(Some("Test")).set("fTest3", "-42.42");
    conf.with_section(Some("Test")).set("fTest4", ".5");
    conf.with_section(Some("Test")).set("fTest5", "2.");
    conf.with_section(Some("Test")).set("fTest6", "");

    assert_eq!(
        conf.f32(Some("Test"), "fTest1"),
        Some(42.0),
        "Expected integer number \"42\" to be parsed",
    );
    assert_eq!(
        conf.f32(Some("Test"), "fTest2"),
        Some(42.5),
        "Expected floating point number \"42.5\" to be parsed",
    );
    assert_eq!(
        conf.f32(Some("Test"), "fTest3"),
        Some(-42.42),
        "Expected abbreviated floating point number \"-42.42\" to be parsed",
    );
    assert_eq!(
        conf.f32(Some("Test"), "fTest4"),
        Some(0.5),
        "Expected floating point number with leading decimal point \".5\" to be parsed",
    );
    assert_eq!(
        conf.f32(Some("Test"), "fTest5"),
        Some(2.0),
        "Expected floating point number with trailing decimal point \"2.\" to be parsed",
    );
    assert_eq!(
        conf.f32(Some("Test"), "fTest6"),
        Some(0.0),
        "Expected empty string to be parsed to zero",
    );
}

#[test]
fn setting_f32() {
    let mut conf = Ini::new();
    conf.set_f32(Some("Test"), "fTest1", 42.0);
    conf.set_f32(Some("Test"), "fTest2", 42.00001);
    conf.set_f32(Some("Test"), "fTest3", -42.0);
    conf.set_f32(Some("Test"), "fTest4", 0.0);
    assert_eq!(conf.get_from(Some("Test"), "fTest1"), Some("42"));
    assert_eq!(conf.get_from(Some("Test"), "fTest2"), Some("42.00001")); // test fails if we go further than the 5th digit after the point
    assert_eq!(conf.get_from(Some("Test"), "fTest3"), Some("-42"));
    assert_eq!(conf.get_from(Some("Test"), "fTest4"), Some("0"));
}

#[test]
fn getting_bool() {
    let mut conf = Ini::new();
    conf.with_section(Some("Test")).set("bEmpty", "");
    conf.with_section(Some("Test")).set("bTrue", "1");
    conf.with_section(Some("Test")).set("bFalse", "0");

    assert_eq!(
        conf.bool(Some("Test"), "bEmpty"),
        Some(false),
        "Expected empty string to be interpreted as false",
    );
    assert_eq!(
        conf.bool(Some("Test"), "bTrue"),
        Some(true),
        "Expected \"1\" to be interpreted as true",
    );
    assert_eq!(
        conf.bool(Some("Test"), "bFalse"),
        Some(false),
        "Expected \"0\" to be interpreted as false",
    );
}

#[test]
fn setting_bool() {
    let mut conf = Ini::new();
    conf.set_bool(Some("Test"), "bTrue", true);
    conf.set_bool(Some("Test"), "bFalse", false);
    assert_eq!(conf.get_from(Some("Test"), "bTrue"), Some("1"));
    assert_eq!(conf.get_from(Some("Test"), "bFalse"), Some("0"));
}

#[test]
fn getting_list() {
    let mut conf = Ini::new();
    conf.with_section(Some("Test")).set(
        "sResourceArchive2List",
        "File.ba2,File2.ba2, File with spaces.ba2 ,File.ba2",
    );
    conf.with_section(Some("Test"))
        .set("MimeType", "application/json;application/yaml");
    conf.with_section(Some("Test"))
        .set("EmptyItems", "application/json;;application/yaml;");

    assert_eq!(
        conf.list(Some("Test"), "sResourceArchive2List", ","),
        Some(vec![
            "File.ba2".to_string(),
            "File2.ba2".to_string(),
            "File with spaces.ba2".to_string(),
            "File.ba2".to_string(),
        ])
    );
    assert_eq!(
        conf.list(Some("Test"), "MimeType", ";"),
        Some(vec![
            "application/json".to_string(),
            "application/yaml".to_string(),
        ])
    );
    assert_eq!(
        conf.list(Some("Test"), "EmptyItems", ";"),
        Some(vec![
            "application/json".to_string(),
            "application/yaml".to_string(),
        ])
    );
}

#[test]
fn setting_list() {
    let mut conf = Ini::new();
    conf.set_list(
        Some("Test"),
        "sResourceArchive2List",
        ",",
        vec![
            "File.ba2".to_string(),
            "File2.ba2".to_string(),
            "File.ba2".to_string(),
        ],
    );
    assert_eq!(
        conf.get_from(Some("Test"), "sResourceArchive2List"),
        Some("File.ba2,File2.ba2,File.ba2")
    );
}

#[test]
fn case_insensitive_sections() {
    // Note: Duplicate sections behave a bit weird... `get_from` and `section` only search/return the first matching section.
    let result = Ini::load_from_str(indoc! {"
        [Gameplay]
        uVATSGrenadeMineTargetingMode = 2
    "});
    assert!(result.is_ok(), "{}", result.unwrap_err());

    let conf = result.unwrap();
    println!("{:?}", conf);
    assert_eq!(
        conf.i32(Some("Gameplay"), "uVATSGrenadeMineTargetingMode"),
        Some(2),
        "should get [Gameplay] uVATSGrenadeMineTargetingMode (original case)"
    );
    assert_eq!(
        conf.i32(Some("GamePlay"), "uVATSGrenadeMineTargetingMode"),
        Some(2),
        "should get [GamePlay] uVATSGrenadeMineTargetingMode (differing case)"
    );
}

#[test]
fn successful_parse() {
    let result = Ini::load_from_str(indoc! {"
        bVal1 = 1

        ; This comment should be ignored
            \t; Spaces before comments shouldn't matter
        [Section1]
        iVal2 = 42 ; Inline comments should also be ignored
        sVal3 = mySecure123PasswordWith;Special#Characters
    "});
    assert!(result.is_ok(), "{}", result.unwrap_err());

    let conf = result.unwrap();
    assert_eq!(conf.bool(None, "bVal1"), Some(true));
    assert_eq!(conf.i32(Some("Section1"), "iVal2"), Some(42));
    assert_eq!(
        conf.string(Some("Section1"), "sVal3"),
        Some("mySecure123PasswordWith;Special#Characters".to_string())
    );
}

#[test]
fn failed_parse() {
    let result = Ini::load_from_str(indoc! {"
        [Section
        = broken
    "});
    assert!(result.is_err());
}

#[test]
fn escape_backslashes_in_ini() {
    let result = ini_from_string(
        indoc! {r#"
        path = C:\Users\username\Downloads
    "#},
        &IniReadOptions::game_defaults(),
    );
    assert!(result.is_ok());

    let conf = result.unwrap();
    assert_eq!(
        conf.string(None, "path").unwrap(),
        r"C:\Users\username\Downloads"
    );
}

#[test]
fn ini_to_string_line_separators() {
    let mut conf = Ini::new();
    conf.with_section(Some("Section")).set("key", "value");

    let crlf = ini_to_string(
        &conf,
        &IniWriteOptions {
            line_separator: LineSeparator::CRLF,
            ..Default::default()
        },
    )
    .unwrap();
    assert!(crlf.contains("[Section]\r\nkey=value\r\n"));

    let lf = ini_to_string(
        &conf,
        &IniWriteOptions {
            line_separator: LineSeparator::LF,
            ..Default::default()
        },
    )
    .unwrap();
    assert!(lf.contains("[Section]\nkey=value\n"));
    assert!(!lf.contains('\r'));
}

#[test]
fn ini_to_string_strip_newlines() {
    let mut conf = Ini::new();
    conf.with_section(Some("Section"))
        .set("key", "line1\nline2\r\nline3");

    // Without stripping, rust-ini escapes newlines as literal "\n" / "\r":
    let default = ini_to_string(&conf, &IniWriteOptions::default()).unwrap();
    assert!(default.contains(r"key=line1\nline2\r\nline3"));

    // With stripping, the newlines are removed from the value:
    let stripped = ini_to_string(
        &conf,
        &IniWriteOptions {
            strip_newlines: true,
            ..Default::default()
        },
    )
    .unwrap();
    assert!(stripped.contains("key=line1line2line3"));
    assert!(!stripped.contains(r"\n"));

    // The original ini is left untouched:
    assert_eq!(
        conf.string(Some("Section"), "key").unwrap(),
        "line1\nline2\r\nline3"
    );
}

#[test]
fn ini_string_round_trip() {
    let mut conf = Ini::new();
    conf.with_section(Some("Section")).set("key", "value");

    let saved = ini_to_string(&conf, &IniWriteOptions::default()).unwrap();
    let loaded = ini_from_string(&saved, &IniReadOptions::default()).unwrap();

    assert_eq!(loaded.string(Some("Section"), "key").unwrap(), "value");
}

#[test]
fn windows_path_round_trip_is_idempotent() {
    // Game-style ini content with raw windows paths, including values
    // with a trailing backslash followed by another key:
    let content = indoc! {r#"
        [General]
        sGamePath=D:\XboxGames\Fallout 76\Content
        sResourceDataDirsFinal=STRINGS\, TERRAIN\
        sDownloadPath=C:\Users\username\Downloads\
        uGameEdition=4
    "#};

    let ini = ini_from_string(content, &IniReadOptions::game_defaults()).unwrap();
    assert_eq!(
        ini.string(Some("General"), "sGamePath").unwrap(),
        r#"D:\XboxGames\Fallout 76\Content"#
    );
    assert_eq!(
        ini.string(Some("General"), "sResourceDataDirsFinal")
            .unwrap(),
        r#"STRINGS\, TERRAIN\"#
    );

    // Compare against the whole output, indoc strings use LF line endings:
    let write_options = IniWriteOptions {
        line_separator: LineSeparator::LF,
        ..IniWriteOptions::game_defaults()
    };

    // load -> save must reproduce the input exactly: no duplicated
    // backslashes, and a trailing backslash must not cause the next
    // line to be parsed as part of the current value:
    let saved = ini_to_string(&ini, &write_options).unwrap();
    assert_eq!(saved, content);

    // load -> save -> load must keep all values intact:
    let reloaded = ini_from_string(&saved, &IniReadOptions::game_defaults()).unwrap();
    assert_eq!(
        reloaded.string(Some("General"), "sGamePath").unwrap(),
        r#"D:\XboxGames\Fallout 76\Content"#
    );
    assert_eq!(
        reloaded
            .string(Some("General"), "sResourceDataDirsFinal")
            .unwrap(),
        r#"STRINGS\, TERRAIN\"#
    );
    assert_eq!(
        reloaded.string(Some("General"), "sDownloadPath").unwrap(),
        r#"C:\Users\username\Downloads\"#
    );
    assert_eq!(
        reloaded.string(Some("General"), "uGameEdition").unwrap(),
        "4"
    );

    // Saving the reloaded ini must produce the exact same output:
    let saved_again = ini_to_string(&reloaded, &write_options).unwrap();
    assert_eq!(saved, saved_again);
}

/// Write options matching the game defaults, but with LF line endings,
/// so outputs can be compared against indoc strings directly.
fn game_write_options_lf() -> IniWriteOptions {
    IniWriteOptions {
        line_separator: LineSeparator::LF,
        ..IniWriteOptions::game_defaults()
    }
}

#[test]
fn duplicate_keys_first_value_loaded() {
    let ini = ini_from_string(
        indoc! {"
        [S]
        a=1
        a=2
        b=4
    "},
        &IniReadOptions::game_defaults(),
    )
    .unwrap();

    // The game loads the first value, following duplicates are ignored:
    assert_eq!(ini.string(Some("S"), "a").unwrap(), "1");
}

#[test]
fn duplicate_keys_preserved_on_save() {
    let content = indoc! {"
        [S]
        a=1
        a=2
        b=4
    "};
    let ini = ini_from_string(content, &IniReadOptions::game_defaults()).unwrap();

    let saved = ini_to_string(&ini, &game_write_options_lf()).unwrap();
    assert_eq!(saved, content);
}

#[test]
fn duplicate_keys_set_updates_first_and_preserves_rest() {
    let mut ini = ini_from_string(
        indoc! {"
        [S]
        a=1
        a=2
        b=4
    "},
        &IniReadOptions::game_defaults(),
    )
    .unwrap();

    ini.set_string(Some("S"), "a", "9");

    // The game updates the first occurrence in place and preserves
    // following duplicates as they are:
    let saved = ini_to_string(&ini, &game_write_options_lf()).unwrap();
    assert_eq!(
        saved,
        indoc! {"
        [S]
        a=9
        a=2
        b=4
    "}
    );
}

#[test]
fn duplicate_sections_first_loaded_rest_ignored() {
    let ini = ini_from_string(
        indoc! {"
        [S]
        a=1
        [S]
        b=2
    "},
        &IniReadOptions::game_defaults(),
    )
    .unwrap();

    // The game loads the first section, following duplicates are completely
    // ignored, even for keys not present in the first section:
    assert_eq!(ini.string(Some("S"), "a").unwrap(), "1");
    assert_eq!(ini.string(Some("S"), "b"), None);
}

#[test]
fn duplicate_sections_preserved_on_save() {
    let ini = ini_from_string(
        indoc! {"
        [S]
        a=1
        [S]
        b=2
    "},
        &IniReadOptions::game_defaults(),
    )
    .unwrap();

    // Both sections are preserved, the writer separates sections
    // with a blank line:
    let saved = ini_to_string(&ini, &game_write_options_lf()).unwrap();
    assert_eq!(
        saved,
        indoc! {"
        [S]
        a=1

        [S]
        b=2
    "}
    );
}

#[test]
fn duplicate_sections_new_key_appended_to_first() {
    let mut ini = ini_from_string(
        indoc! {"
        [S]
        a=1
        [S]
        b=2
    "},
        &IniReadOptions::game_defaults(),
    )
    .unwrap();

    ini.set_string(Some("S"), "c", "3");

    // New keys are appended to the first found section:
    let saved = ini_to_string(&ini, &game_write_options_lf()).unwrap();
    assert_eq!(
        saved,
        indoc! {"
        [S]
        a=1
        c=3

        [S]
        b=2
    "}
    );
}

#[test]
fn case_insensitive_reads() {
    let ini = ini_from_string(
        indoc! {"
        [Interface]
        Key=1
    "},
        &IniReadOptions::game_defaults(),
    )
    .unwrap();

    assert_eq!(ini.string(Some("interface"), "KEY").unwrap(), "1");
    assert_eq!(ini.string(Some("iNtErFaCe"), "kEy").unwrap(), "1");
}

#[test]
fn case_preserved_on_save() {
    let content = indoc! {"
        [Interface]
        Key=1
    "};
    let ini = ini_from_string(content, &IniReadOptions::game_defaults()).unwrap();

    let saved = ini_to_string(&ini, &game_write_options_lf()).unwrap();
    assert_eq!(saved, content);
}

#[test]
fn case_preserved_when_setting_via_different_casing() {
    let mut ini = ini_from_string(
        indoc! {"
        [Interface]
        Key=1
    "},
        &IniReadOptions::game_defaults(),
    )
    .unwrap();

    ini.set_string(Some("interface"), "KEY", "2");
    ini.set_string(Some("INTERFACE"), "NewKey", "3");

    // Casing is kept as is, nothing is normalized to the casing
    // used in the set calls:
    let saved = ini_to_string(&ini, &game_write_options_lf()).unwrap();
    assert_eq!(
        saved,
        indoc! {"
        [Interface]
        Key=2
        NewKey=3
    "}
    );
}

#[test]
fn multi_section_round_trip_stabilizes() {
    let ini = ini_from_string(
        indoc! {"
        [A]
        x=1
        [B]
        y=2
    "},
        &IniReadOptions::game_defaults(),
    )
    .unwrap();

    // The writer normalizes section separation to a blank line:
    let first = ini_to_string(&ini, &game_write_options_lf()).unwrap();
    assert_eq!(
        first,
        indoc! {"
        [A]
        x=1

        [B]
        y=2
    "}
    );

    // ... and round-trips are stable from then on:
    let reloaded = ini_from_string(&first, &IniReadOptions::game_defaults()).unwrap();
    let second = ini_to_string(&reloaded, &game_write_options_lf()).unwrap();
    assert_eq!(first, second);
}

#[test]
fn set_existing_key_keeps_its_position() {
    let mut ini = ini_from_string(
        indoc! {"
        [S]
        a=1
        b=2
        c=3
    "},
        &IniReadOptions::game_defaults(),
    )
    .unwrap();

    ini.set_string(Some("S"), "b", "9");

    // The game updates keys in place, rust-ini's set would move
    // the key to the end of the section:
    let saved = ini_to_string(&ini, &game_write_options_lf()).unwrap();
    assert_eq!(
        saved,
        indoc! {"
        [S]
        a=1
        b=9
        c=3
    "}
    );
}

#[test]
fn delete_key_removes_all_duplicates_in_first_section() {
    let mut ini = ini_from_string(
        indoc! {"
        [S]
        a=1
        a=2
        b=4
    "},
        &IniReadOptions::game_defaults(),
    )
    .unwrap();

    ini.delete_from(Some("S"), "a");

    // All duplicates in the first section must be removed, otherwise
    // stale values would be read and written back:
    assert!(!ini.has(Some("S"), "a"));
    assert_eq!(ini.string(Some("S"), "b").unwrap(), "4");

    let saved = ini_to_string(&ini, &game_write_options_lf()).unwrap();
    assert_eq!(
        saved,
        indoc! {"
        [S]
        b=4
    "}
    );
}

/// Tests for `ini_to_string_preserve` and the `preserve_comments` write option.
mod preserve_tests {
    use std::fs;

    use indoc::indoc;
    use ini::Ini;
    use tempfile::tempdir;

    use super::game_write_options_lf;
    use crate::utils::ini::{
        IniAccessors, IniReadOptions, IniWriteOptions, ini_from_string, ini_to_file, ini_to_string,
        ini_to_string_preserve,
    };

    fn preserve_options_lf() -> IniWriteOptions {
        IniWriteOptions {
            preserve_comments: true,
            ..game_write_options_lf()
        }
    }

    #[test]
    fn updates_a_value_in_place() {
        let original = indoc! {"
        ; header
        [Display]
        ; resolution comment
        iSize W=1920 ; keep me
        iSize H=1080
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("Display"), "iSize W", 2560);

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        ; header
        [Display]
        ; resolution comment
        iSize W=2560 ; keep me
        iSize H=1080
    "}
        );
    }

    #[test]
    fn adds_new_keys_to_their_section() {
        let original = indoc! {"
        ; top
        [A]
        key1=1

        [B]
        key2=2
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("A"), "key3", 3);
        ini.set_i32(Some("B"), "key2", 22);

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        ; top
        [A]
        key1=1
        key3=3

        [B]
        key2=22
    "}
        );
    }

    #[test]
    fn adds_missing_sections_at_the_end() {
        let original = indoc! {"
        [A]
        key1=1
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("A"), "key1", 2);
        ini.set_i32(Some("C"), "key9", 9);

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1=2
        [C]
        key9=9
    "}
        );
    }

    #[test]
    fn removes_deleted_keys() {
        let original = indoc! {"
        [A]
        ; note
        key1=1
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.delete_from(Some("A"), "key1");

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [A]
        ; note
    "}
        );
    }

    #[test]
    fn matches_keys_case_insensitively() {
        let original = indoc! {"
        [Display]
        isize w=1920
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("Display"), "iSize W", 2560);

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [Display]
        isize w=2560
    "}
        );
    }

    #[test]
    fn puts_general_keys_before_the_first_section() {
        let original = indoc! {"
        [A]
        key1=1
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_string(None, "bTop", "x");

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        bTop=x
        [A]
        key1=1
    "}
        );
    }

    #[test]
    fn merges_duplicate_keys_per_occurrence() {
        let original = indoc! {"
        [S]
        ; first a
        a=1
        a=2
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_string(Some("S"), "a", "9");

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [S]
        ; first a
        a=9
        a=2
    "}
        );
    }

    #[test]
    fn merges_duplicate_sections_per_occurrence() {
        let original = indoc! {"
        [S]
        a=1
        [S]
        b=2
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_string(Some("S"), "b", "9");

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [S]
        a=1
        b=9
        [S]
        b=2
    "}
        );
    }

    #[test]
    fn ini_to_string_ignores_preserve_comments() {
        let original = indoc! {"
        ; comment
        [A]
        key1=1
    "};
        let ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();

        let rendered = ini_to_string(&ini, &preserve_options_lf()).unwrap();

        assert_eq!(
            rendered,
            indoc! {"
        [A]
        key1=1
    "}
        );
    }

    #[test]
    fn renders_plain_when_preserve_comments_is_off() {
        let original = indoc! {"
        ; comment
        [A]
        key1=1
    "};
        let ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        let options = IniWriteOptions {
            preserve_comments: false,
            ..game_write_options_lf()
        };

        let merged = ini_to_string_preserve(&ini, original, &options).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1=1
    "}
        );
    }

    #[test]
    fn preserves_crlf_line_endings() {
        let original = indoc! {"
        ; header
        [A]
        key1=1
    "}
        .replace('\n', "\r\n");
        let mut ini = ini_from_string(&original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_string(Some("A"), "key1", "2");

        let merged =
            ini_to_string_preserve(&ini, &original, &IniWriteOptions::game_defaults()).unwrap();

        assert_eq!(merged, original.replace("key1=1", "key1=2"));
    }

    #[test]
    fn creates_a_missing_file() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("Fallout76Custom.ini");

        let mut ini = Ini::new();
        ini.set_string(Some("A"), "key1", "1");

        ini_to_file(&ini, &path, &preserve_options_lf()).unwrap();

        assert_eq!(
            fs::read_to_string(&path).unwrap(),
            indoc! {"
        [A]
        key1=1
    "}
        );
    }

    #[test]
    fn ini_to_file_preserves_comments() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("Fallout76Prefs.ini");
        let original = indoc! {"
        ; header
        [Display]
        iSize W=1920 ; keep me
    "};
        fs::write(&path, original).unwrap();

        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("Display"), "iSize W", 2560);

        ini_to_file(&ini, &path, &preserve_options_lf()).unwrap();

        assert_eq!(
            fs::read_to_string(&path).unwrap(),
            indoc! {"
        ; header
        [Display]
        iSize W=2560 ; keep me
    "}
        );
    }

    #[test]
    fn ini_to_file_replaces_the_file_without_leaving_temporary_files() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("Fallout76Prefs.ini");
        fs::write(&path, "[Display]\r\niSize W=1920\r\n").unwrap();

        let mut ini = ini_from_string(
            "[Display]\niSize W=1920\n",
            &IniReadOptions::game_defaults(),
        )
        .unwrap();
        ini.set_i32(Some("Display"), "iSize W", 2560);

        ini_to_file(&ini, &path, &preserve_options_lf()).unwrap();

        let mut entries: Vec<String> = fs::read_dir(dir.path())
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().to_string())
            .collect();
        entries.sort();
        assert_eq!(entries, ["Fallout76Prefs.ini"]);
        assert_eq!(
            fs::read_to_string(&path).unwrap(),
            indoc! {"
        [Display]
        iSize W=2560
    "}
        );
    }

    #[cfg(unix)]
    #[test]
    fn ini_to_file_does_not_replace_a_read_only_file() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("Fallout76Custom.ini");
        let original = "[A]\nkey1=1\n";
        fs::write(&path, original).unwrap();
        crate::utils::fs_util::set_file_readonly(&path, true).unwrap();

        if fs::OpenOptions::new().write(true).open(&path).is_ok() {
            // Permissions aren't enforced here (running as root), so there is
            // nothing to test:
            return;
        }

        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("A"), "key1", 2);

        let result = ini_to_file(&ini, &path, &preserve_options_lf());

        assert!(result.is_err(), "writing a read-only file must fail");
        assert_eq!(
            fs::read_to_string(&path).unwrap(),
            original,
            "the read-only file must be left untouched"
        );

        // Allow the temporary directory to be cleaned up again:
        crate::utils::fs_util::set_file_readonly(&path, false).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn ini_to_file_keeps_the_file_permissions() {
        use std::os::unix::fs::PermissionsExt;

        let dir = tempdir().unwrap();
        let path = dir.path().join("Fallout76Custom.ini");
        fs::write(&path, "[A]\nkey1=1\n").unwrap();
        fs::set_permissions(&path, fs::Permissions::from_mode(0o600)).unwrap();

        let mut ini = ini_from_string("[A]\nkey1=1\n", &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("A"), "key1", 2);

        ini_to_file(&ini, &path, &preserve_options_lf()).unwrap();

        let mode = fs::metadata(&path).unwrap().permissions().mode() & 0o777;
        assert_eq!(mode, 0o600, "the file permissions must be kept");
    }

    #[cfg(unix)]
    #[test]
    fn ini_to_file_writes_through_symlinks() {
        use std::os::unix::fs::symlink;

        let dir = tempdir().unwrap();
        let target = dir.path().join("Fallout76Prefs.ini");
        let link = dir.path().join("Fallout76Prefs.ini.link");
        fs::write(&target, "").unwrap();
        symlink(&target, &link).unwrap();

        let mut ini = Ini::new();
        ini.set_string(Some("A"), "key1", "1");

        ini_to_file(&ini, &link, &IniWriteOptions::default()).unwrap();

        // The link is kept, the file it points to was written:
        assert!(
            fs::symlink_metadata(&link)
                .unwrap()
                .file_type()
                .is_symlink()
        );
        assert_eq!(
            fs::read_to_string(&target).unwrap(),
            indoc! {"
        [A]
        key1=1
    "}
        );
    }

    #[test]
    fn preserve_comments_in_ini() {
        let original = indoc! {"
        ; header
        [Display]
        ; resolution comment
        iSize W=1920 ; keep me
        iSize H=1080
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("Display"), "iSize W", 2560);
        ini.set_i32(Some("Display"), "iSize H", 1440);
        ini.set_f32(Some("Display"), "fDefaultWorldFOV", 100f32);

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        ; header
        [Display]
        ; resolution comment
        iSize W=2560 ; keep me
        iSize H=1440
        fDefaultWorldFOV=100
    "}
        );
    }

    #[test]
    fn preserve_comments_when_keys_are_removed() {
        let original = indoc! {"
        ; header a
        [A] ; section A inline comment
        ; comment key1
        key1=1 ; inline comment key1

        ; header b
        [B]
        ; comment key2
        key2=2 ; inline comment key2

        ; header c
        [C]
        ; comment key3
        key3=3 ; inline comment key3
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.delete_from(Some("B"), "key2");

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        ; header a
        [A] ; section A inline comment
        ; comment key1
        key1=1 ; inline comment key1

        ; header b
        [B]
        ; comment key2
        ; inline comment key2

        ; header c
        [C]
        ; comment key3
        key3=3 ; inline comment key3
    "}
        );
    }

    #[test]
    fn preserve_comments_when_sections_are_removed() {
        let original = indoc! {"
        ; header a
        [A]
        ; comment key1
        key1=1 ; inline comment key1

        ; header b
        [B]
        ; comment key2
        key2=2 ; inline comment key2

        ; header c
        [C]
        ; comment key3
        key3=3 ; inline comment key3
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.delete(Some("B"));

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        ; header a
        [A]
        ; comment key1
        key1=1 ; inline comment key1

        ; header b
        ; comment key2
        ; inline comment key2

        ; header c
        [C]
        ; comment key3
        key3=3 ; inline comment key3
    "}
        );
    }

    #[test]
    fn section_inline_comments_round_trip() {
        let original = indoc! {"
        ; header
        [A] ; section A inline comment
        key1=1
    "};
        let ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(merged, original);
    }

    #[test]
    fn inline_comment_without_space_is_part_of_the_value() {
        // Caveat: diverges from the game, which also supports `;` directly
        // after the value. rust-ini only treats `;`/`#` preceded by
        // whitespace as an inline comment, so `key=value;comment` parses
        // as the value `value;comment`.
        let original = indoc! {"
        [A]
        key1=1;comment
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        assert_eq!(ini.string(Some("A"), "key1").unwrap(), "1;comment");

        // Unchanged, the value (and with it the `;comment` text) round-trips:
        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();
        assert_eq!(merged, original);

        // On change the old value is replaced, taking the `;comment` text with it:
        ini.set_i32(Some("A"), "key1", 2);
        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();
        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1=2
    "}
        );
    }

    #[test]
    fn section_header_forms_round_trip() {
        // rust-ini accepts all these header forms, so the merge must
        // recognize the same ones to keep the keys in their sections:
        let original = indoc! {"
        [A] ; comment
        key1=1
        [B];comment
        key2=2
        [ C ]
        key3=3
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("B"), "key2", 20);

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [A] ; comment
        key1=1
        [B];comment
        key2=20
        [ C ]
        key3=3
    "}
        );
    }

    // --- Unchanged round-trips must reproduce the input exactly ---

    #[test]
    fn round_trip_empty_values() {
        let original = indoc! {"
        [A]
        key1=
        key3= ; comment
        key4=1
    "};
        let ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();
        assert_eq!(merged, original);

        // Whitespace around an empty value is preserved as well:
        let original = "[A]\nkey2 = \n";
        let ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();
        assert_eq!(merged, original);
    }

    #[test]
    fn round_trip_empty_sections() {
        let original = indoc! {"
        [A]
        key1=1

        [B]

        [C]
        ; only a comment

        [D]
        key4=4
    "};
        let ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();
        assert_eq!(merged, original);
    }

    #[test]
    fn round_trip_colon_separator() {
        let original = indoc! {"
        [A]
        key1: 1
        key2=2
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("A"), "key2", 20);

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        // The original separator and spacing are kept, only values change:
        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1: 1
        key2=20
    "}
        );
    }

    #[test]
    fn round_trip_trailing_value_whitespace_is_normalized() {
        // rust-ini trims values on parse, so trailing whitespace after a
        // value is lost even on an unchanged round-trip. Cosmetic only,
        // the value itself is unchanged.
        let original = "[A]\nkey1=1 \n";
        let ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();
        assert_eq!(merged, "[A]\nkey1=1\n");
    }

    // --- Placement of new keys and sections ---

    #[test]
    fn new_key_lands_before_trailing_section_comment() {
        let original = indoc! {"
        [A]
        key1=1
        ; trailing comment of A

        [B]
        key2=2
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("A"), "key3", 3);

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1=1
        key3=3
        ; trailing comment of A

        [B]
        key2=2
    "}
        );
    }

    #[test]
    fn new_key_keeps_header_comment_attached_to_next_section() {
        let original = indoc! {"
        [A]
        key1=1

        ; header b
        [B]
        key2=2
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("A"), "key3", 3);

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1=1
        key3=3

        ; header b
        [B]
        key2=2
    "}
        );
    }

    #[test]
    fn new_key_in_empty_section_lands_after_its_comments() {
        // Current behavior: the new key is inserted after the section's
        // comment lines. The alternative would be right after the header.
        let original = indoc! {"
        [A]
        ; section comment

        [B]
        key2=2
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("A"), "key1", 1);

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [A]
        ; section comment
        key1=1

        [B]
        key2=2
    "}
        );
    }

    #[test]
    fn new_section_is_appended_after_a_file_footer_comment() {
        // Current behavior: a new section is appended at the very end,
        // after any trailing comments, without a blank line separator.
        let original = indoc! {"
        [A]
        key1=1
        ; footer
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("C"), "key9", 9);

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1=1
        ; footer
        [C]
        key9=9
    "}
        );
    }

    #[test]
    fn new_general_key_lands_after_leading_comments() {
        let original = indoc! {"
        ; file header

        [A]
        key1=1
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_string(None, "bTop", "x");

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        ; file header
        bTop=x

        [A]
        key1=1
    "}
        );
    }

    // Our API can only append new sections and keys, but the merge should
    // stay sane if the rendered order ever differs from the file:

    #[test]
    fn new_section_in_rendered_middle_or_start_is_appended_at_end() {
        let original = indoc! {"
        [A]
        key1=1
        [C]
        key3=3
    "};
        let mut ini = Ini::new();
        ini.with_section(Some("B")).set("key2", "2");
        ini.with_section(Some("A")).set("key1", "1");
        ini.with_section(Some("C")).set("key3", "3");

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1=1
        [C]
        key3=3
        [B]
        key2=2
    "}
        );
    }

    #[test]
    fn new_keys_land_at_section_end_regardless_of_rendered_position() {
        let original = indoc! {"
        [A]
        key1=1
        key3=3
    "};
        let mut ini = Ini::new();
        ini.with_section(Some("A")).set("key0", "0");
        ini.with_section(Some("A")).set("key1", "1");
        ini.with_section(Some("A")).set("key2", "2");
        ini.with_section(Some("A")).set("key3", "3");

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        // Missing keys are appended at the end of the section, in
        // rendered order:
        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1=1
        key3=3
        key0=0
        key2=2
    "}
        );
    }

    // --- Removals ---

    #[test]
    fn removed_first_and_last_sections() {
        let original = indoc! {"
        ; header a
        [A]
        key1=1

        ; header b
        [B]
        key2=2

        ; header c
        [C]
        key3=3
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.delete(Some("A"));
        ini.delete(Some("C"));

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        ; header a

        ; header b
        [B]
        key2=2

        ; header c
    "}
        );
    }

    #[test]
    fn removed_section_header_inline_comment_survives() {
        // A deleted section's header comment survives as a standalone
        // line, symmetric to deleted keys.
        let original = indoc! {"
        [A]
        key1=1
        [B] ; section b comment
        key2=2
        [C]
        key3=3
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.delete(Some("B"));

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1=1
        ; section b comment
        [C]
        key3=3
    "}
        );
    }

    #[test]
    fn key_moved_to_another_section() {
        let original = indoc! {"
        [A]
        key1=1
        key2=2
        [B]
        key3=3
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.delete_from(Some("A"), "key2");
        ini.set_i32(Some("B"), "key2", 20);

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1=1
        [B]
        key3=3
        key2=20
    "}
        );
    }

    // --- Reordering (simulated, our API cannot reorder) ---

    #[test]
    fn reordered_sections_keep_original_layout() {
        let original = indoc! {"
        [A]
        key1=1
        [B]
        key2=2
    "};
        let mut ini = Ini::new();
        ini.with_section(Some("B")).set("key2", "20");
        ini.with_section(Some("A")).set("key1", "10");

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        // The original layout wins, values are updated in place:
        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1=10
        [B]
        key2=20
    "}
        );
    }

    #[test]
    fn reordered_keys_keep_original_layout() {
        let original = indoc! {"
        [A]
        key1=1
        key2=2
        key3=3
    "};
        let mut ini = Ini::new();
        ini.with_section(Some("A")).set("key3", "30");
        ini.with_section(Some("A")).set("key1", "10");
        ini.with_section(Some("A")).set("key2", "20");

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1=10
        key2=20
        key3=30
    "}
        );
    }

    // --- Empty values ---

    #[test]
    fn setting_and_clearing_values() {
        let original = indoc! {"
        [A]
        key1=
        key2=2
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("A"), "key1", 5);
        ini.set_string(Some("A"), "key2", "");

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        [A]
        key1=5
        key2=
    "}
        );
    }

    #[test]
    fn new_general_key_keeps_comment_attached_to_next_section() {
        let original = indoc! {"
        bTop=x
        ; header a
        [A]
        key1=1
    "};
        let mut ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_string(None, "bNew", "y");

        let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();

        assert_eq!(
            merged,
            indoc! {"
        bTop=x
        bNew=y
        ; header a
        [A]
        key1=1
    "}
        );
    }

    #[test]
    fn round_trip_empty_value_with_inline_comment() {
        // rust-ini only strips an inline comment when a value character
        // precedes it, so `key= ; comment` parses as the value `; comment`.
        // The merge mirrors that rule and round-trips all variants exactly:
        for original in [
            "[A]\nkey= ; comment\n",
            "[A]\nkey=  ;  comment\n",
            "[A]\nkey=\t; comment\n",
            "[A]\nkey= # comment\n",
            "[A]\nkey=1\t; comment\n",
            "[A]\nkey=1  ;  comment\n",
        ] {
            let ini = ini_from_string(original, &IniReadOptions::game_defaults()).unwrap();
            let merged = ini_to_string_preserve(&ini, original, &preserve_options_lf()).unwrap();
            assert_eq!(merged, original, "round-trip failed for {original:?}");
        }
    }

    #[test]
    fn bom_is_stripped_on_read() {
        let bom = char::from_u32(0xFEFF).unwrap();
        let original = format!("{bom}[A]\nkey1=1\n");
        let ini = ini_from_string(&original, &IniReadOptions::game_defaults()).unwrap();
        assert_eq!(ini.string(Some("A"), "key1").unwrap(), "1");
    }

    #[test]
    fn bom_round_trip_preserve() {
        let bom = char::from_u32(0xFEFF).unwrap();
        let original = format!("{bom}[A]\nkey1=1\n");
        let mut ini = ini_from_string(&original, &IniReadOptions::game_defaults()).unwrap();
        ini.set_i32(Some("A"), "key1", 2);

        let merged = ini_to_string_preserve(&ini, &original, &preserve_options_lf()).unwrap();

        // The output is written without a BOM, but structure and values
        // are merged correctly:
        assert_eq!(merged, "[A]\nkey1=2\n");
    }
}
