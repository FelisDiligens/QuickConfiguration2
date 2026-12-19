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

/// Tests for `write_preserving_comments` (keeps comments when saving ini files).
mod preserve_tests {
    use std::fs;

    use ini::{Ini, LineSeparator, WriteOption};
    use tempfile::tempdir;

    use crate::utils::ini::{IniAccessors, write_preserving_comments};

    fn crlf_write_option() -> WriteOption {
        WriteOption {
            line_separator: LineSeparator::CRLF,
            ..Default::default()
        }
    }

    #[test]
    fn preserving_comments_updates_a_value_in_place() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("Fallout76Prefs.ini");
        fs::write(
            &path,
            "; header\r\n[Display]\r\n; resolution comment\r\niSize W=1920 ; keep me\r\niSize H=1080\r\n",
        )
        .unwrap();

        let mut ini = Ini::load_from_file(&path).unwrap();
        ini.set_i32(Some("Display"), "iSize W", 2560);

        write_preserving_comments(&path, &ini, crlf_write_option()).unwrap();

        assert_eq!(
            fs::read_to_string(&path).unwrap(),
            "; header\r\n[Display]\r\n; resolution comment\r\niSize W=2560 ; keep me\r\niSize H=1080\r\n"
        );
    }

    #[test]
    fn preserving_comments_adds_new_keys_to_their_section() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("Fallout76Prefs.ini");
        fs::write(&path, "; top\r\n[A]\r\nkey1=1\r\n\r\n[B]\r\nkey2=2\r\n").unwrap();

        let mut ini = Ini::load_from_file(&path).unwrap();
        ini.set_i32(Some("A"), "key3", 3);
        ini.set_i32(Some("B"), "key2", 22);

        write_preserving_comments(&path, &ini, crlf_write_option()).unwrap();

        assert_eq!(
            fs::read_to_string(&path).unwrap(),
            "; top\r\n[A]\r\nkey1=1\r\nkey3=3\r\n\r\n[B]\r\nkey2=22\r\n"
        );
    }

    #[test]
    fn preserving_comments_adds_missing_sections_at_the_end() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("Fallout76Prefs.ini");
        fs::write(&path, "[A]\r\nkey1=1\r\n").unwrap();

        let mut ini = Ini::load_from_file(&path).unwrap();
        ini.set_i32(Some("A"), "key1", 2);
        ini.set_i32(Some("C"), "key9", 9);

        write_preserving_comments(&path, &ini, crlf_write_option()).unwrap();

        assert_eq!(
            fs::read_to_string(&path).unwrap(),
            "[A]\r\nkey1=2\r\n[C]\r\nkey9=9\r\n"
        );
    }

    #[test]
    fn preserving_comments_removes_deleted_keys() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("Fallout76Prefs.ini");
        fs::write(&path, "[A]\r\n; note\r\nkey1=1\r\n").unwrap();

        let mut ini = Ini::load_from_file(&path).unwrap();
        ini.delete_from(Some("A"), "key1");

        write_preserving_comments(&path, &ini, crlf_write_option()).unwrap();

        assert_eq!(fs::read_to_string(&path).unwrap(), "[A]\r\n; note\r\n");
    }

    #[test]
    fn preserving_comments_matches_keys_case_insensitively() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("Fallout76Prefs.ini");
        fs::write(&path, "[Display]\r\nisize w=1920\r\n").unwrap();

        let mut ini = Ini::load_from_file(&path).unwrap();
        ini.set_i32(Some("Display"), "iSize W", 2560);

        write_preserving_comments(&path, &ini, crlf_write_option()).unwrap();

        assert_eq!(
            fs::read_to_string(&path).unwrap(),
            "[Display]\r\nisize w=2560\r\n"
        );
    }

    #[test]
    fn preserving_comments_creates_a_missing_file() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("Fallout76Custom.ini");

        let mut ini = Ini::new();
        ini.with_section(Some("A")).set("key1", "1");

        write_preserving_comments(&path, &ini, crlf_write_option()).unwrap();

        assert_eq!(fs::read_to_string(&path).unwrap(), "[A]\r\nkey1=1\r\n");
    }

    #[test]
    fn preserving_comments_puts_general_keys_before_the_first_section() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("Fallout76Prefs.ini");
        fs::write(&path, "[A]\r\nkey1=1\r\n").unwrap();

        let mut ini = Ini::load_from_file(&path).unwrap();
        ini.set_to(None::<String>, "bTop".to_string(), "x".to_string());

        write_preserving_comments(&path, &ini, crlf_write_option()).unwrap();

        assert_eq!(
            fs::read_to_string(&path).unwrap(),
            "bTop=x\r\n[A]\r\nkey1=1\r\n"
        );
    }
}
