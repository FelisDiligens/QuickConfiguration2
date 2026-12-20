//! Helper functions for preprocessing ini content before parsing
//! and ini values before writing.

use ini::Ini;

// https://github.com/zonyitoo/rust-ini/issues/130
/// Fixes issue #130 (Windows Path \ gets lost after parsing) for rust-ini,
/// by simply replacing all occurrences of `\` with `\\`.
/// Use this function before calling `Ini::load_from_str`.
///
/// Note: the returned string always uses `\n` line endings, regardless of
/// the input's line endings. This is fine for parsing (rust-ini accepts both),
/// but don't use the output for anything that depends on the original
/// line-ending style.
pub fn escape_windows_path_separators<S: AsRef<str>>(s: S) -> String {
    let mut result = String::with_capacity(s.as_ref().len());
    for line in s.as_ref().lines() {
        if line.trim().contains("=") {
            let mut splits = line.splitn(2, "=");
            if let Some(_key) = splits.next()
                && let Some(value) = splits.next()
            {
                let transformed_value = value.replace(r"\", r"\\");
                let transformed_line = line.replacen(value, &transformed_value, 1);
                result.push_str(&transformed_line);
                result.push('\n');
                continue;
            }
        }
        result.push_str(line);
        result.push('\n');
    }
    result
}

/// Strips all newline characters (`\r` and `\n`) from all values of an ini in place.
///
/// rust-ini escapes newlines in values as literal `\n` when writing,
/// so this must be applied to the values before writing,
/// not to the written output.
pub fn strip_newlines(ini: &mut Ini) {
    for (_section, properties) in ini.iter_mut() {
        for (_key, value) in properties.iter_mut() {
            value.retain(|c| c != '\r' && c != '\n');
        }
    }
}
