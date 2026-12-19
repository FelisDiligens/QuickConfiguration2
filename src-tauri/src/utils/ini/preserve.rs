use std::collections::{HashMap, HashSet};
use std::fs;
use std::io;
use std::path::Path;

use ini::{Ini, WriteOption};

struct ParsedKey {
    lookup: String,
    line: String,
    value: String,
}

struct ParsedSection {
    header: String,
    lookup: Option<String>,
    keys: Vec<ParsedKey>,
}

/// Writes an `Ini` to a file without dropping the comments of that file.
///
/// `rust-ini` does not keep comments in memory, so a plain write would remove
/// every comment line and every inline comment. This function merges the
/// in-memory values into the current file text instead: comments, blank lines
/// and the order of the keys are kept, changed values are replaced in place,
/// new keys are added to their section and missing sections are added at the
/// end of the file. Deleted keys are removed from the file.
///
/// If the file cannot be read, the function falls back to
/// [`Ini::write_to_file_opt`].
pub fn write_preserving_comments<P: AsRef<Path>>(
    path: P,
    ini: &Ini,
    opt: WriteOption,
) -> io::Result<()> {
    let path = path.as_ref();
    let original = match fs::read_to_string(path) {
        Ok(text) => text,
        Err(err) if err.kind() == io::ErrorKind::NotFound => {
            log::trace!("Creating '{}' without comments to preserve", path.display());
            return ini.write_to_file_opt(path, opt);
        }
        Err(err) => {
            log::warn!(
                "Couldn't read '{}' to preserve its comments: {err}",
                path.display()
            );
            return ini.write_to_file_opt(path, opt);
        }
    };

    let rendered = render(ini, &opt)?;
    let merged = merge(&original, &rendered);
    fs::write(path, merged)
}

fn render(ini: &Ini, opt: &WriteOption) -> io::Result<String> {
    let mut buffer = Vec::new();
    ini.write_to_opt(&mut buffer, opt.clone())?;
    String::from_utf8(buffer).map_err(|err| io::Error::new(io::ErrorKind::InvalidData, err))
}

fn merge(original: &str, rendered: &str) -> String {
    let newline = if rendered.contains("\r\n") {
        "\r\n"
    } else {
        "\n"
    };
    let sections = parse_rendered(rendered);

    let mut values: HashMap<(Option<String>, String), String> = HashMap::new();
    for section in &sections {
        for key in &section.keys {
            values.insert(
                (section.lookup.clone(), key.lookup.clone()),
                key.value.clone(),
            );
        }
    }

    let mut out: Vec<String> = Vec::new();
    let mut current: Option<String> = None;
    let mut seen: HashSet<(Option<String>, String)> = HashSet::new();
    let mut section_ends: HashMap<Option<String>, usize> = HashMap::new();

    for line in original.lines() {
        let trimmed = line.trim_start();

        if trimmed.is_empty() {
            out.push(line.to_string());
            continue;
        }

        if trimmed.starts_with(';') || trimmed.starts_with('#') {
            out.push(line.to_string());
            section_ends.insert(current.clone(), out.len());
            continue;
        }

        if let Some(name) = section_name(line) {
            current = Some(name.to_lowercase());
            out.push(line.to_string());
            section_ends.insert(current.clone(), out.len());
            continue;
        }

        let Some((key, separator, rest)) = split_key_line(line) else {
            out.push(line.to_string());
            section_ends.insert(current.clone(), out.len());
            continue;
        };

        let lookup = (current.clone(), key.trim().to_lowercase());
        seen.insert(lookup.clone());

        let Some(value) = values.get(&lookup) else {
            log::trace!("Removing ini key '{}' that was deleted", key.trim());
            continue;
        };

        let (leading_whitespace, comment) = split_inline_comment(rest);
        out.push(format!(
            "{key}{separator}{leading_whitespace}{value}{comment}"
        ));
        section_ends.insert(current.clone(), out.len());
    }

    let mut insertions: Vec<(usize, Vec<String>)> = Vec::new();
    let mut appended: Vec<String> = Vec::new();

    for section in &sections {
        let missing: Vec<&ParsedKey> = section
            .keys
            .iter()
            .filter(|key| !seen.contains(&(section.lookup.clone(), key.lookup.clone())))
            .collect();
        if missing.is_empty() {
            continue;
        }

        let lines: Vec<String> = missing.iter().map(|key| key.line.clone()).collect();
        match (section.lookup.is_none(), section_ends.get(&section.lookup)) {
            (true, None) => insertions.push((0, lines)),
            (_, Some(end)) => insertions.push((*end, lines)),
            _ => {
                if !section.header.is_empty() {
                    appended.push(section.header.clone());
                }
                appended.extend(lines);
            }
        }
    }

    insertions.sort_by(|left, right| right.0.cmp(&left.0));
    for (index, lines) in insertions {
        let index = index.min(out.len());
        for (offset, line) in lines.into_iter().enumerate() {
            out.insert(index + offset, line);
        }
    }
    out.extend(appended);

    let mut result = out.join(newline);
    result.push_str(newline);
    result
}

fn parse_rendered(rendered: &str) -> Vec<ParsedSection> {
    let mut sections = vec![ParsedSection {
        header: String::new(),
        lookup: None,
        keys: Vec::new(),
    }];

    for line in rendered.lines() {
        if let Some(name) = section_name(line) {
            sections.push(ParsedSection {
                header: line.to_string(),
                lookup: Some(name.to_lowercase()),
                keys: Vec::new(),
            });
            continue;
        }

        let Some((key, value)) = line.split_once('=') else {
            continue;
        };

        if let Some(section) = sections.last_mut() {
            section.keys.push(ParsedKey {
                lookup: key.trim().to_lowercase(),
                line: line.to_string(),
                value: value.to_string(),
            });
        }
    }

    sections
}

fn section_name(line: &str) -> Option<&str> {
    let trimmed = line.trim();
    let inner = trimmed.strip_prefix('[')?.strip_suffix(']')?;
    Some(inner)
}

fn split_key_line(line: &str) -> Option<(&str, &str, &str)> {
    let index = line.find(|character| character == '=' || character == ':')?;
    let (key, rest) = line.split_at(index);
    let (separator, rest) = rest.split_at(1);
    Some((key, separator, rest))
}

fn split_inline_comment(rest: &str) -> (&str, &str) {
    let leading_end = rest.len() - rest.trim_start().len();
    let mut whitespace_start: Option<usize> = None;

    for (index, character) in rest.char_indices() {
        if character == ' ' || character == '\t' {
            whitespace_start.get_or_insert(index);
            continue;
        }
        if (character == ';' || character == '#') && whitespace_start.is_some() {
            let start = whitespace_start.unwrap_or(index);
            return (&rest[..leading_end.min(start)], &rest[start..]);
        }
        whitespace_start = None;
    }

    (&rest[..leading_end], "")
}
