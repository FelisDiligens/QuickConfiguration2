//! Text merging helpers for preserving comments when writing ini files.
//! rust-ini does not store comments, so a plain write would drop them.
//!
//! Used by ini_to_string_preserve in the io module, which also owns the
//! file I/O.

use std::collections::HashMap;
use std::collections::HashSet;

struct ParsedKey {
    lookup: String,
    line: String,
    value: String,
}

struct ParsedSection {
    header: String,
    lookup: Option<String>,
    occurrence: usize,
    keys: Vec<ParsedKey>,
}

/// Merges the rendered ini text into `original`, keeping its comments,
/// blank lines and key order: changed values are replaced in place, new keys
/// are added after the last key line of their section (before any trailing
/// comments), missing sections are appended at the end and deleted keys and
/// sections are removed.
///
/// Comments are never lost: standalone comment lines are kept as they are,
/// and inline comments on deleted keys or section headers survive as
/// standalone comment lines. Section headers may carry inline comments
/// (`[Name] ; comment`), which are preserved.
///
/// Duplicate keys and sections are merged per occurrence: the first original
/// occurrence gets the first rendered value, and so on (like the game does).
pub(crate) fn merge(original: &str, rendered: &str, newline: &str) -> String {
    // rust-ini cannot parse a UTF-8 BOM, so it is stripped on read (see
    // ini_from_string); strip it here as well so the first line is still
    // recognized. The output is written without a BOM.
    let original = original.strip_prefix('\u{FEFF}').unwrap_or(original);

    let sections = parse_rendered(rendered);

    // Sections present in the rendered ini, by (lowercased name, occurrence):
    let rendered_sections: HashSet<(Option<String>, usize)> = sections
        .iter()
        .map(|section| (section.lookup.clone(), section.occurrence))
        .collect();

    // Rendered key occurrences per (section, key), in file order:
    let mut values: HashMap<(Option<String>, usize, String), Vec<&ParsedKey>> = HashMap::new();
    for section in &sections {
        for key in &section.keys {
            values
                .entry((
                    section.lookup.clone(),
                    section.occurrence,
                    key.lookup.clone(),
                ))
                .or_default()
                .push(key);
        }
    }

    let mut out: Vec<String> = Vec::new();
    let mut current: (Option<String>, usize) = (None, 0);
    // Whether the current section has seen a key line yet. Comments only
    // advance the insertion point while this is false, so new keys land
    // after the last key line instead of after trailing comments.
    let mut current_has_keys = false;
    let mut section_counts: HashMap<Option<String>, usize> = HashMap::new();
    let mut seen: HashMap<(Option<String>, usize, String), usize> = HashMap::new();
    let mut section_ends: HashMap<(Option<String>, usize), usize> = HashMap::new();

    for line in original.lines() {
        let trimmed = line.trim_start();
        let indent = &line[..line.len() - trimmed.len()];

        if trimmed.is_empty() {
            out.push(line.to_string());
            continue;
        }

        if trimmed.starts_with(';') || trimmed.starts_with('#') {
            out.push(line.to_string());
            if !current_has_keys {
                section_ends.insert(current.clone(), out.len());
            }
            continue;
        }

        if let Some((name, comment)) = split_section_header(line) {
            let lookup = Some(name.to_lowercase());
            let count = section_counts.entry(lookup.clone()).or_insert(0);
            current = (lookup, *count);
            *count += 1;
            current_has_keys = false;

            if rendered_sections.contains(&current) {
                out.push(line.to_string());
            } else {
                // The section was deleted: drop its header, but keep an
                // inline comment on it as a standalone comment line.
                log::trace!("Removing ini section '{name}' that was deleted");
                if let Some(comment) = comment {
                    out.push(format!("{indent}{comment}"));
                }
            }
            section_ends.insert(current.clone(), out.len());
            continue;
        }

        let Some((key, separator, rest)) = split_key_line(line) else {
            out.push(line.to_string());
            if !current_has_keys {
                section_ends.insert(current.clone(), out.len());
            }
            continue;
        };

        let lookup = (current.0.clone(), current.1, key.trim().to_lowercase());
        let count = seen.entry(lookup.clone()).or_insert(0);
        let index = *count;
        *count += 1;

        let Some(parsed) = values
            .get(&lookup)
            .and_then(|occurrences| occurrences.get(index))
        else {
            // The key was deleted: drop its line, but keep an inline
            // comment on it as a standalone comment line.
            current_has_keys = true;
            log::trace!("Removing ini key '{}' that was deleted", key.trim());
            let (_, comment) = split_inline_comment(rest);
            let comment = comment.trim_start();
            if !comment.is_empty() {
                out.push(format!("{indent}{comment}"));
                section_ends.insert(current.clone(), out.len());
            }
            continue;
        };

        current_has_keys = true;
        let (leading_whitespace, comment) = split_inline_comment(rest);
        out.push(format!(
            "{key}{separator}{leading_whitespace}{}{comment}",
            parsed.value
        ));
        section_ends.insert(current.clone(), out.len());
    }

    // Insert the rendered keys that don't exist in the original yet:
    let mut insertions: Vec<(usize, Vec<String>)> = Vec::new();
    let mut appended: Vec<String> = Vec::new();

    for section in &sections {
        let section_id = (section.lookup.clone(), section.occurrence);
        let mut key_occurrences: HashMap<&str, usize> = HashMap::new();
        let mut missing: Vec<String> = Vec::new();

        for key in &section.keys {
            let count = key_occurrences.entry(key.lookup.as_str()).or_insert(0);
            let index = *count;
            *count += 1;

            let lookup = (section_id.0.clone(), section_id.1, key.lookup.clone());
            let consumed = seen.get(&lookup).copied().unwrap_or(0);
            if index >= consumed {
                missing.push(key.line.clone());
            }
        }

        if missing.is_empty() {
            continue;
        }

        match section_ends.get(&section_id) {
            Some(end) => insertions.push((*end, missing)),
            None if section.lookup.is_none() => insertions.push((0, missing)),
            None => {
                if !section.header.is_empty() {
                    appended.push(section.header.clone());
                }
                appended.extend(missing);
            }
        }
    }

    insertions.sort_by_key(|item| std::cmp::Reverse(item.0));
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
        occurrence: 0,
        keys: Vec::new(),
    }];
    let mut section_counts: HashMap<Option<String>, usize> = HashMap::new();

    for line in rendered.lines() {
        if let Some(name) = section_name(line) {
            let lookup = Some(name.to_lowercase());
            let count = section_counts.entry(lookup.clone()).or_insert(0);
            let occurrence = *count;
            *count += 1;
            sections.push(ParsedSection {
                header: line.to_string(),
                lookup,
                occurrence,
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

/// Parses a section header line like `[Name] ; comment`, accepting the same
/// forms rust-ini accepts: optional leading whitespace, a trimmed name and
/// an optional inline comment (`;` or `#`, with or without preceding
/// whitespace) after the closing bracket.
///
/// Returns the section name and the inline comment (from the `;`/`#`
/// onward). Lines with other trailing content after `]` are no headers:
/// rust-ini misparses those (the rest ends up in the next key).
fn split_section_header(line: &str) -> Option<(&str, Option<&str>)> {
    let trimmed = line.trim();
    let inner = trimmed.strip_prefix('[')?;
    let end = inner.find(']')?;
    let rest = inner[end + 1..].trim_start();
    if !rest.is_empty() && !rest.starts_with(';') && !rest.starts_with('#') {
        return None;
    }
    let comment = (!rest.is_empty()).then_some(rest);
    Some((inner[..end].trim(), comment))
}

/// Returns the trimmed name of a section header line, see
/// [`split_section_header`].
fn section_name(line: &str) -> Option<&str> {
    split_section_header(line).map(|(name, _)| name)
}

fn split_key_line(line: &str) -> Option<(&str, &str, &str)> {
    let index = line.find(['=', ':'])?;
    let (key, rest) = line.split_at(index);
    let (separator, rest) = rest.split_at(1);
    Some((key, separator, rest))
}

/// Splits the part after the separator into leading whitespace and inline
/// comment. Mirrors rust-ini's parsing: a `;`/`#` only starts an inline
/// comment when a value character precedes the separating whitespace.
/// Otherwise (e.g. `key= ; comment` with an empty value) the comment text is
/// part of the value, and treating it as a comment here would duplicate it
/// on the way out.
fn split_inline_comment(rest: &str) -> (&str, &str) {
    let leading_end = rest.len() - rest.trim_start().len();
    let mut whitespace_start: Option<usize> = None;
    let mut seen_value = false;

    for (index, character) in rest.char_indices() {
        if matches!(character, ' ' | '\t') {
            whitespace_start.get_or_insert(index);
            continue;
        }
        if matches!(character, ';' | '#')
            && seen_value
            && let Some(start) = whitespace_start
        {
            return (&rest[..leading_end.min(start)], &rest[start..]);
        }
        seen_value = true;
        whitespace_start = None;
    }

    (&rest[..leading_end], "")
}
