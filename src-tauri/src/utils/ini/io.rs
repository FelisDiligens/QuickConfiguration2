//! Wrapper functions around rust-ini's load and save functions,
//! accepting our own options structs instead of rust-ini's
//! `ParseOption` / `WriteOption`.

use std::fs;
use std::io::{BufWriter, Write};
use std::path::Path;

use ini::Ini;

use super::helpers::{escape_windows_path_separators, strip_newlines};

/// Options for reading ini files, see [`ini_from_file`] and [`ini_from_string`].
#[derive(Debug, Clone, Default)]
pub struct IniReadOptions {
    /// Calls [`escape_windows_path_separators`] on the input before parsing,
    /// works around rust-ini issue #130 (Windows paths losing their `\`).
    pub escape_windows_path_separators: bool,
}

impl IniReadOptions {
    /// Defaults for reading the game's ini files (Fallout76.ini, Fallout76Prefs.ini,
    /// Fallout76Custom.ini): escapes windows path separators on parsing, so rust-ini
    /// doesn't drop the backslashes from windows paths (rust-ini#130).
    pub fn game_defaults() -> Self {
        Self {
            escape_windows_path_separators: true,
        }
    }

    /// Defaults for reading the legacy v1 config.ini: escapes windows path
    /// separators on parsing, so rust-ini doesn't drop the backslashes from
    /// windows paths (rust-ini#130).
    pub fn legacy_defaults() -> Self {
        Self {
            escape_windows_path_separators: true,
        }
    }
}

/// Newline style used when writing ini files.
///
/// This duplicates rust-ini's `LineSeparator`, so our options don't leak
/// rust-ini types into the public API.
#[derive(Debug, Copy, Clone, Eq, PartialEq, Default)]
pub enum LineSeparator {
    /// Uses `\r\n` as newline separator.
    CRLF,
    /// Uses `\n` as newline separator.
    /// Maps to rust-ini's `LineSeparator::CR`, which despite its name writes `\n`.
    LF,
    /// System-dependent newline separator (`\n` on UNIX, `\r\n` on Windows).
    #[default]
    SystemDefault,
}

impl From<LineSeparator> for ini::LineSeparator {
    fn from(value: LineSeparator) -> Self {
        match value {
            LineSeparator::CRLF => ini::LineSeparator::CRLF,
            LineSeparator::LF => ini::LineSeparator::CR,
            LineSeparator::SystemDefault => ini::LineSeparator::SystemDefault,
        }
    }
}

/// Policies for escaping characters in ini values when writing.
///
/// This is a subset of rust-ini's `EscapePolicy`, so our options
/// don't leak rust-ini types into the public API.
#[derive(Debug, Copy, Clone, Eq, PartialEq, Default)]
pub enum EscapePolicy {
    /// Escape absolutely nothing, values are written raw.
    /// Combine with [`IniWriteOptions::strip_newlines`], so newlines
    /// in values don't break the file structure.
    Nothing,
    /// Only escape the most necessary things: backslashes and control
    /// characters, like rust-ini's `EscapePolicy::Basics`.
    #[default]
    Basics,
}

impl From<EscapePolicy> for ini::EscapePolicy {
    fn from(value: EscapePolicy) -> Self {
        match value {
            EscapePolicy::Nothing => ini::EscapePolicy::Nothing,
            EscapePolicy::Basics => ini::EscapePolicy::Basics,
        }
    }
}

/// Options for writing ini files, see [`ini_to_file`] and [`ini_to_string`].
#[derive(Debug, Clone, Default)]
pub struct IniWriteOptions {
    /// Strips newlines from ini values before writing, see [`strip_newlines`].
    pub strip_newlines: bool,
    /// Newline style used between lines, defaults to [`LineSeparator::SystemDefault`].
    pub line_separator: LineSeparator,
    /// How characters in values are escaped, defaults to [`EscapePolicy::Basics`].
    pub escape_policy: EscapePolicy,
}

impl IniWriteOptions {
    /// Defaults for writing the game's ini files: CRLF line endings (Fallout 76
    /// is a windows game), no escaping of backslashes and stripped newlines,
    /// so windows paths survive load -> save -> load round-trips unchanged
    /// (reading escapes the path separators, see [`IniReadOptions::game_defaults`]).
    pub fn game_defaults() -> Self {
        Self {
            strip_newlines: true,
            line_separator: LineSeparator::CRLF,
            escape_policy: EscapePolicy::Nothing,
        }
    }

    /// Defaults for writing the legacy v1 config.ini: LF line endings,
    /// no escaping of backslashes and stripped newlines.
    pub fn legacy_defaults() -> Self {
        Self {
            strip_newlines: true,
            line_separator: LineSeparator::LF,
            escape_policy: EscapePolicy::Nothing,
        }
    }
}

/// Loads an ini file from disk.
///
/// Reads the file to a string and parses it like [`ini_from_string`].
/// IO errors are returned as [`ini::Error::Io`], parse errors as [`ini::Error::Parse`].
pub fn ini_from_file<P: AsRef<Path>>(path: P, options: &IniReadOptions) -> Result<Ini, ini::Error> {
    let content = fs::read_to_string(path).map_err(ini::Error::Io)?;
    ini_from_string(content, options).map_err(ini::Error::Parse)
}

/// Parses an ini from a string.
///
/// If [`IniReadOptions::escape_windows_path_separators`] is set,
/// runs [`escape_windows_path_separators`] on the input first.
pub fn ini_from_string<S: AsRef<str>>(
    s: S,
    options: &IniReadOptions,
) -> Result<Ini, ini::ParseError> {
    if options.escape_windows_path_separators {
        Ini::load_from_str_opt(
            &escape_windows_path_separators(s),
            ini::ParseOption::default(),
        )
    } else {
        Ini::load_from_str_opt(s.as_ref(), ini::ParseOption::default())
    }
}

/// Writes an ini to a file, applying the given [`IniWriteOptions`].
pub fn ini_to_file<P: AsRef<Path>>(
    ini: &Ini,
    path: P,
    options: &IniWriteOptions,
) -> std::io::Result<()> {
    let file = fs::File::create(path)?;
    let mut writer = BufWriter::new(file);
    write_to_writer(ini, &mut writer, options)
}

/// Serializes an ini to a string, applying the given [`IniWriteOptions`].
pub fn ini_to_string(ini: &Ini, options: &IniWriteOptions) -> anyhow::Result<String> {
    let mut buf = BufWriter::new(Vec::new());
    write_to_writer(ini, &mut buf, options)?;
    let bytes = buf.into_inner()?;
    Ok(String::from_utf8(bytes)?)
}

fn write_to_writer<W: Write>(
    ini: &Ini,
    writer: &mut W,
    options: &IniWriteOptions,
) -> std::io::Result<()> {
    let write_options = ini::WriteOption {
        escape_policy: options.escape_policy.into(),
        line_separator: options.line_separator.into(),
        ..Default::default()
    };

    if options.strip_newlines {
        // rust-ini escapes newlines in values as literal "\n" when writing,
        // so stripping has to happen on the values before writing:
        let mut stripped = ini.clone();
        strip_newlines(&mut stripped);
        stripped.write_to_opt(writer, write_options)
    } else {
        ini.write_to_opt(writer, write_options)
    }
}
