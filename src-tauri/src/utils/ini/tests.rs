#![cfg(test)]

use indoc::indoc;
use ini::Ini;

use crate::utils::ini::{
    IniAccessors, IniWriterExt, game_parse_options, game_write_options, legacy_parse_options,
};

fn game_write_options_lf() -> ini::WriteOption {
    ini::WriteOption {
        line_separator: ini::LineSeparator::LF, // Needs to be LF, because comparison strings are LF
        ..game_write_options()
    }
}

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
    let result = Ini::load_from_str_opt(
        indoc! {"
            [Gameplay]
            uVATSGrenadeMineTargetingMode = 2
        "},
        game_parse_options(),
    );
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
fn case_duplicate_sections() {
    // Expect them to be merged:
    let result = Ini::load_from_str_opt(
        indoc! {"
            [Gameplay]
            uVATSGrenadeMineTargetingMode = 2

            [GamePlay]
            fFloatingQuestMarkersDistance = 100.0
        "},
        game_parse_options(),
    );
    assert!(result.is_ok(), "{}", result.unwrap_err());

    let conf = result.unwrap();
    assert_eq!(
        conf.i32(Some("Gameplay"), "uVATSGrenadeMineTargetingMode"),
        Some(2),
        "should get [Gameplay] uVATSGrenadeMineTargetingMode (first section)"
    );
    assert_eq!(
        conf.f32(Some("GamePlay"), "fFloatingQuestMarkersDistance"),
        Some(100.0),
        "should get [GamePlay] fFloatingQuestMarkersDistance (second section)"
    );
}

#[test]
fn successful_parse() {
    let result = Ini::load_from_str_opt(
        indoc! {"
            bVal1 = 1

            ; This comment should be ignored
                \t; Spaces before comments shouldn't matter
            [Section1]
            iVal2 = 42 ; Inline comments should also be ignored
            sVal3 = mySecure123PasswordWith;Special#Characters
        "},
        game_parse_options(),
    );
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
    let result = Ini::load_from_str_opt(
        indoc! {"
            [Section
            = broken
        "},
        game_parse_options(),
    );
    assert!(result.is_err());
}

#[test]
fn backslashes_preserved_when_escape_disabled() {
    let result = Ini::load_from_str_opt(
        indoc! {r#"
            path = C:\Users\username\Downloads
        "#},
        game_parse_options(),
    );
    assert!(result.is_ok());

    let conf = result.unwrap();
    assert_eq!(
        conf.string(None, "path").unwrap(),
        r"C:\Users\username\Downloads"
    );
}

#[test]
fn saves_backslashes_without_escaping() {
    let parsed = Ini::load_from_str_opt(
        indoc! {r#"
            path = C:\Users\username\Downloads
        "#},
        game_parse_options(),
    );
    assert!(parsed.is_ok());

    let conf = parsed.unwrap();
    let result = conf.write_to_string_opt(game_write_options_lf()).unwrap();
    assert_eq!(
        result,
        indoc! {r#"
            path=C:\Users\username\Downloads
        "#},
    );
}

#[test]
fn loads_and_writes_game_ini() {
    let game_ini = std::fs::read_to_string("./tests/fixtures/Fallout76Prefs.ini")
        .expect("test fixture to exist and load");
    let parsed = Ini::load_from_str_opt(&game_ini, game_parse_options());
    assert!(parsed.is_ok());

    let result = parsed
        .unwrap()
        .write_to_string_opt(game_write_options())
        .unwrap();
    let expected_result = std::fs::read_to_string("./tests/fixtures/Fallout76Prefs_formatted.ini")
        .expect("test fixture to exist and load");
    assert_eq!(result, expected_result);
}

#[test]
fn loads_and_writes_game_ini_idempotent() {
    let formatted_game_ini =
        std::fs::read_to_string("./tests/fixtures/Fallout76Prefs_formatted.ini")
            .expect("test fixture to exist and load");
    let parsed = Ini::load_from_str_opt(&formatted_game_ini, game_parse_options());
    assert!(parsed.is_ok());

    let result = parsed
        .unwrap()
        .write_to_string_opt(game_write_options())
        .unwrap();
    assert_eq!(result, formatted_game_ini);
}

#[test]
fn preserve_comments_in_ini() {
    let parsed = Ini::load_from_str_opt(
        indoc! {r#"
            ; header
            [Display]
            ; resolution comment
            iSize W=1920 ; keep me
            iSize H=1080
        "#},
        game_parse_options(),
    );
    assert!(parsed.is_ok());

    let mut conf = parsed.unwrap();
    conf.set_i32(Some("Display"), "iSize W", 2560);
    conf.set_i32(Some("Display"), "iSize H", 1440);
    conf.set_f32(Some("Display"), "fDefaultWorldFOV", 100f32);

    let result = conf.write_to_string_opt(game_write_options_lf()).unwrap();
    let expected_result = indoc! {r#"
        ; header
        [Display]
        ; resolution comment
        iSize W=2560 ; keep me
        iSize H=1440
        fDefaultWorldFOV=100
    "#};
    assert_eq!(result, expected_result);
}

#[test]
fn preserve_comments_when_keys_are_removed() {
    let parsed = Ini::load_from_str_opt(
        indoc! {r#"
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
        "#},
        game_parse_options(),
    );
    assert!(parsed.is_ok());

    let mut conf = parsed.unwrap();
    conf.delete_from(Some("B"), "key2");

    let result = conf.write_to_string_opt(game_write_options_lf()).unwrap();
    let expected_result = indoc! {r#"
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
    "#};
    assert_eq!(result, expected_result);
}

#[test]
fn preserve_comments_when_sections_are_removed() {
    let parsed = Ini::load_from_str_opt(
        indoc! {r#"
            ; header a
            [A]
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
        "#},
        game_parse_options(),
    );
    assert!(parsed.is_ok());

    let mut conf = parsed.unwrap();
    conf.delete(Some("B"));

    let result = conf.write_to_string_opt(game_write_options_lf()).unwrap();
    let expected_result = indoc! {r#"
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
    "#};
    assert_eq!(result, expected_result);
}

#[test]
fn preserve_trailing_comments_in_ini() {
    let parsed = Ini::load_from_str_opt(
        indoc! {r#"
            [Display]
            iSize W=1920

            ; trailing comment
        "#},
        game_parse_options(),
    );
    assert!(parsed.is_ok());

    let mut conf = parsed.unwrap();
    conf.set_i32(Some("Display"), "iSize W", 2560);

    let result = conf.write_to_string_opt(game_write_options_lf()).unwrap();
    let expected_result = indoc! {r#"
        [Display]
        iSize W=2560

        ; trailing comment
    "#};
    assert_eq!(result, expected_result);
}

#[test]
fn merge_duplicate_sections_preserves_comments() {
    // Duplicate headers are merged; comments of the repeated header stay with its own keys
    let input = indoc! {r#"
        ; a
        [A] ; first header comment
        x=1
        ; b
        [A] ; second header comment
        y=2
    "#};
    let parsed = Ini::load_from_str_opt(input, game_parse_options());
    assert!(parsed.is_ok());

    let conf = parsed.unwrap();
    assert_eq!(conf.i32(Some("a"), "x"), Some(1));
    assert_eq!(conf.i32(Some("A"), "y"), Some(2));

    let result = conf.write_to_string_opt(game_write_options_lf()).unwrap();
    let expected_result = indoc! {r#"
        ; a
        [A] ; first header comment
        x=1
        ; b
        ; second header comment
        y=2
    "#};
    assert_eq!(result, expected_result);
}

#[test]
fn discard_duplicate_keys() {
    // Duplicate keys are illegal in game ini files: the first value wins and
    // later occurrences (including case variants) are discarded on parse.
    let result = Ini::load_from_str_opt(
        indoc! {"
            [Gameplay]
            uVATSGrenadeMineTargetingMode = 2
            uVATSGrenadeMineTargetingMode = 3
            UVATSGrenadeMineTargetingMode = 4
        "},
        game_parse_options(),
    );
    assert!(result.is_ok(), "{}", result.unwrap_err());

    let conf = result.unwrap();
    assert_eq!(
        conf.i32(Some("Gameplay"), "uVATSGrenadeMineTargetingMode"),
        Some(2),
        "first occurrence wins"
    );

    // Only the surviving occurrence is written back
    let written = conf.write_to_string_opt(game_write_options_lf()).unwrap();
    assert_eq!(written.matches("uVATSGrenadeMineTargetingMode").count(), 1);
}

#[test]
fn legacy_parse_options_discard_duplicate_keys() {
    let result = Ini::load_from_str_opt(
        indoc! {"
            [General]
            sVersion=1.12.9
            sVersion=1.13.0
        "},
        legacy_parse_options(),
    );
    assert!(result.is_ok(), "{}", result.unwrap_err());

    let conf = result.unwrap();
    assert_eq!(
        conf.string(Some("General"), "sVersion").as_deref(),
        Some("1.12.9"),
        "first occurrence wins"
    );
}

#[test]
fn value_ending_in_backslash_roundtrip() {
    // A value ending in a backslash must not swallow the next line on reload:
    // with enabled_escape disabled, a backslash before a line break is verbatim.
    let mut conf = Ini::new();
    conf.set_string(Some("Paths"), "sGamePath", "C:\\Games\\Fallout76\\");
    conf.set_string(Some("Paths"), "sOther", "9");

    let written = conf.write_to_string_opt(game_write_options_lf()).unwrap();
    let reloaded = Ini::load_from_str_opt(&written, game_parse_options()).unwrap();
    assert_eq!(
        reloaded.string(Some("Paths"), "sGamePath").as_deref(),
        Some("C:\\Games\\Fallout76\\")
    );
    assert_eq!(
        reloaded.string(Some("Paths"), "sOther").as_deref(),
        Some("9"),
        "the line after a trailing backslash must survive the round-trip"
    );
}

#[test]
fn line_breaks_are_stripped_when_saving() {
    // Game ini values must stay on a single line: line breaks inside keys,
    // values and section names are stripped on save so the written file
    // remains parseable.
    let mut conf = Ini::new();
    conf.set_string(Some("Display"), "sValue", "line1\nline2\r\nline3");

    let written = conf.write_to_string_opt(game_write_options_lf()).unwrap();
    assert_eq!(written, "[Display]\nsValue=line1line2line3\n");

    // Reloading and saving again is stable
    let reloaded = Ini::load_from_str_opt(&written, game_parse_options()).unwrap();
    let rewritten = reloaded.write_to_string_opt(game_write_options_lf()).unwrap();
    assert_eq!(rewritten, written);
}
