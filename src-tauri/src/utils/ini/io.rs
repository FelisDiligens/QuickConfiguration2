//! Wrapper functions around rust-ini's load and save functions,
//! accepting our own options structs instead of rust-ini's
//! `ParseOption` / `WriteOption`.

use std::fs;
use std::io::{BufWriter, Write};
use std::path::Path;

use ini::Ini;

use super::helpers::{escape_windows_path_separators, strip_newlines};
use super::preserve::merge;
use crate::utils::fs_util;

/// Options for reading ini files, see [`ini_from_file`] and [`ini_from_string`].
///
/// Caveat: rust-ini parses quoted values (`key="value"` reads as `value`) and
/// the writers never add the quotes back, so saving turns it into `key=value`.
/// Accepted because no ini file of the game quotes values, and disabling
/// quoting on parsing would break typed reads of quoted numbers (`i32`,
/// `bool`, ...) and truncate quoted values at a `;` or `#`.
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

/// Options for writing ini files, see [`ini_to_file`], [`ini_to_string`]
/// and [`ini_to_string_preserve`].
#[derive(Debug, Clone, Default)]
pub struct IniWriteOptions {
    /// Strips newlines from ini values before writing, see [`strip_newlines`].
    pub strip_newlines: bool,
    /// Newline style used between lines, defaults to [`LineSeparator::SystemDefault`].
    pub line_separator: LineSeparator,
    /// How characters in values are escaped, defaults to [`EscapePolicy::Basics`].
    pub escape_policy: EscapePolicy,
    /// Merges the values into the existing text instead of rewriting it, keeping
    /// its comments, blank lines and key order. Used by [`ini_to_file`] (merges
    /// into the existing file) and [`ini_to_string_preserve`] (merges into the
    /// given original text); [`ini_to_string`] always renders plain, since it
    /// has no original text. Defaults to false.
    pub preserve_comments: bool,
}

impl IniWriteOptions {
    /// Defaults for writing the game's ini files: CRLF line endings (Fallout 76
    /// is a windows game), no escaping of backslashes, stripped newlines and
    /// preserved comments, so windows paths and comments survive
    /// load -> save -> load round-trips unchanged (reading escapes the path
    /// separators, see [`IniReadOptions::game_defaults`]).
    pub fn game_defaults() -> Self {
        Self {
            strip_newlines: true,
            line_separator: LineSeparator::CRLF,
            escape_policy: EscapePolicy::Nothing,
            preserve_comments: true,
        }
    }

    /// Defaults for writing the legacy v1 config.ini: LF line endings,
    /// no escaping of backslashes, stripped newlines and no preserved comments.
    pub fn legacy_defaults() -> Self {
        Self {
            strip_newlines: true,
            line_separator: LineSeparator::LF,
            escape_policy: EscapePolicy::Nothing,
            preserve_comments: false,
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
/// Strips a leading UTF-8 BOM, which rust-ini cannot parse (it would mangle
/// the first line into a garbage key).
///
/// If [`IniReadOptions::escape_windows_path_separators`] is set,
/// runs [`escape_windows_path_separators`] on the input first.
pub fn ini_from_string<S: AsRef<str>>(
    s: S,
    options: &IniReadOptions,
) -> Result<Ini, ini::ParseError> {
    let s = s.as_ref();
    let s = s.strip_prefix('\u{FEFF}').unwrap_or(s);
    if options.escape_windows_path_separators {
        Ini::load_from_str_opt(
            &escape_windows_path_separators(s),
            ini::ParseOption::default(),
        )
    } else {
        Ini::load_from_str_opt(s, ini::ParseOption::default())
    }
}

/// Writes an ini to a file, applying the given [`IniWriteOptions`].
///
/// If [`IniWriteOptions::preserve_comments`] is set, the existing file text is
/// read and the values are merged into it, keeping its comments, blank lines
/// and key order (see [`ini_to_string_preserve`]). If the file doesn't exist
/// or can't be read, falls back to a plain write.
///
/// The file is written atomically (temporary file + rename), so an interrupted
/// write can't leave a truncated ini file behind. Symlinks are written through
/// instead of being replaced by a regular file, a read-only target is not
/// replaced at all (the write fails) and the permissions of the original file
/// are restored afterwards.
pub fn ini_to_file<P: AsRef<Path>>(
    ini: &Ini,
    path: P,
    options: &IniWriteOptions,
) -> std::io::Result<()> {
    let path = path.as_ref();

    let content = if options.preserve_comments {
        match fs::read_to_string(path) {
            Ok(original) => ini_to_string_preserve(ini, &original, options),
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => {
                log::trace!("Creating '{}' without comments to preserve", path.display());
                ini_to_string(ini, options)
            }
            Err(err) => {
                log::warn!(
                    "Couldn't read '{}' to preserve its comments: {err}",
                    path.display()
                );
                ini_to_string(ini, options)
            }
        }
    } else {
        ini_to_string(ini, options)
    }?;

    check_writable(path)?;

    // A rename installs the temporary file with the default permissions of the
    // directory, so remember the ones of the file that is being replaced.
    let permissions = fs::metadata(path)
        .ok()
        .map(|metadata| metadata.permissions());

    // write_atomic renames a temporary file over the target, which would swap a
    // symlink for a regular file instead of updating the file it points to.
    if fs::symlink_metadata(path).is_ok_and(|metadata| metadata.file_type().is_symlink()) {
        fs::write(path, content)?;
    } else {
        fs_util::write_atomic(path, content)?;
    }

    if let Some(permissions) = permissions
        && let Err(err) = fs::set_permissions(path, permissions)
    {
        // The content is already written, so this is not worth failing the save:
        log::warn!(
            "Couldn't restore the permissions of '{}': {err}",
            path.display()
        );
    }

    Ok(())
}

/// Returns the error that a plain write to `path` would fail with, without
/// modifying the file. Missing files are fine, they get created.
///
/// The write in [`ini_to_file`] replaces the file instead of writing through it,
/// so on unix a read-only file would be replaced without complaint (unlinking
/// only needs write access to the directory) while windows refuses. Checking up
/// front keeps both platforms failing, which the read-only handling of
/// `ini_save` and its `bypass_readonly` setting rely on.
fn check_writable(path: &Path) -> std::io::Result<()> {
    match fs::OpenOptions::new().write(true).open(path) {
        Ok(_) => Ok(()),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(err) => {
            log::warn!("Can't write to '{}': {err}", path.display());
            Err(err)
        }
    }
}

/// Serializes an ini to a string, applying the given [`IniWriteOptions`].
///
/// Always renders plain, ignoring [`IniWriteOptions::preserve_comments`],
/// since there is no original text to merge into. Use
/// [`ini_to_string_preserve`] to keep the comments of an existing text.
///
/// Fails with [`std::io::ErrorKind::InvalidData`] if the rendered bytes aren't
/// valid UTF-8 (rust-ini writes the strings it was given, so this shouldn't
/// happen in practice).
pub fn ini_to_string(ini: &Ini, options: &IniWriteOptions) -> std::io::Result<String> {
    let mut buf = BufWriter::new(Vec::new());
    write_to_writer(ini, &mut buf, options)?;
    let bytes = buf.into_inner()?;
    String::from_utf8(bytes)
        .map_err(|err| std::io::Error::new(std::io::ErrorKind::InvalidData, err))
}

/// Renders `ini` and merges the values into `original`, keeping its comments,
/// blank lines and key order: changed values are replaced in place, new keys
/// are added to their section, missing sections are appended at the end and
/// deleted keys and sections are removed.
///
/// Comments are never lost: standalone comment lines are kept as they are,
/// and inline comments on deleted keys or section headers survive as
/// standalone comment lines.
///
/// Duplicate keys and sections are merged per occurrence: the first original
/// occurrence gets the first rendered value, and so on (like the game does).
///
/// Caveat: inline comments on keys are only recognized when separated from
/// the value by whitespace, because rust-ini parses `key=value;comment` as
/// the value `value;comment`. The game also supports `;` directly after the
/// value; for us such text is part of the value and is lost when the key
/// changes.
///
/// Renders plain if [`IniWriteOptions::preserve_comments`] is not set.
/// The merge logic lives in the preserve module.
pub fn ini_to_string_preserve(
    ini: &Ini,
    original: &str,
    options: &IniWriteOptions,
) -> std::io::Result<String> {
    if !options.preserve_comments {
        return ini_to_string(ini, options);
    }

    let rendered = ini_to_string(ini, options)?;
    let separator: ini::LineSeparator = options.line_separator.into();
    Ok(merge(original, &rendered, separator.as_str()))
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
