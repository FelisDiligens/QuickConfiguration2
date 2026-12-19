#[cfg(test)]
pub mod tests;

mod helpers;
mod io;
mod preserve;

pub use helpers::{escape_windows_path_separators, strip_newlines};
pub use io::{
    EscapePolicy, IniReadOptions, IniWriteOptions, LineSeparator, ini_from_file, ini_from_string,
    ini_to_file, ini_to_string, ini_to_string_preserve,
};

use std::io::BufWriter;

use ini::Ini;
use unicase::UniCase;

pub trait IniAccessors {
    fn string(&self, section: Option<&str>, key: &str) -> Option<String>;
    fn set_string(&mut self, section: Option<&str>, key: &str, value: &str);

    fn i32(&self, section: Option<&str>, key: &str) -> Option<i32>;
    fn set_i32(&mut self, section: Option<&str>, key: &str, value: i32);

    fn usize(&self, section: Option<&str>, key: &str) -> Option<usize>;
    fn set_usize(&mut self, section: Option<&str>, key: &str, value: usize);

    fn f32(&self, section: Option<&str>, key: &str) -> Option<f32>;
    fn set_f32(&mut self, section: Option<&str>, key: &str, value: f32);

    fn bool(&self, section: Option<&str>, key: &str) -> Option<bool>;
    fn set_bool(&mut self, section: Option<&str>, key: &str, value: bool);

    fn list(&self, section: Option<&str>, key: &str, sep: &str) -> Option<Vec<String>>;
    fn set_list(&mut self, section: Option<&str>, key: &str, sep: &str, value: Vec<String>);

    fn has(&self, section: Option<&str>, key: &str) -> bool;
}

impl IniAccessors for Ini {
    fn string(&self, section: Option<&str>, key: &str) -> Option<String> {
        self.get_from(section, key).map(|value| value.to_string())
    }

    fn set_string(&mut self, section: Option<&str>, key: &str, value: &str) {
        set_or_update(self, section, key, value);
    }

    fn i32(&self, section: Option<&str>, key: &str) -> Option<i32> {
        let value = self.get_from(section, key)?;
        if value.is_empty() {
            return Some(0);
        }
        match value.parse::<f32>() {
            Ok(number) => Some(number.floor() as i32),
            Err(_) => None,
        }
    }

    fn set_i32(&mut self, section: Option<&str>, key: &str, value: i32) {
        set_or_update(self, section, key, &value.to_string());
    }

    fn usize(&self, section: Option<&str>, key: &str) -> Option<usize> {
        let value = self.get_from(section, key)?;
        if value.is_empty() {
            return Some(0);
        }
        value.parse::<usize>().ok()
    }

    fn set_usize(&mut self, section: Option<&str>, key: &str, value: usize) {
        set_or_update(self, section, key, &value.to_string());
    }

    fn f32(&self, section: Option<&str>, key: &str) -> Option<f32> {
        let value = self.get_from(section, key)?;
        if value.is_empty() {
            return Some(0.0);
        }
        value.parse().ok()
    }

    fn set_f32(&mut self, section: Option<&str>, key: &str, value: f32) {
        set_or_update(self, section, key, &value.to_string());
    }

    fn bool(&self, section: Option<&str>, key: &str) -> Option<bool> {
        let value = self.get_from(section, key)?;
        if value.is_empty() {
            Some(false)
        } else if let Ok(boolean_value) = value.parse::<bool>() {
            Some(boolean_value)
        } else if let Ok(number) = value.parse::<u64>() {
            Some(number > 0)
        } else {
            None
        }
    }

    fn set_bool(&mut self, section: Option<&str>, key: &str, value: bool) {
        set_or_update(self, section, key, if value { "1" } else { "0" });
    }

    fn list(&self, section: Option<&str>, key: &str, sep: &str) -> Option<Vec<String>> {
        let value = self.get_from(section, key)?;
        Some(
            value
                .split(sep)
                .map(|item| item.trim().to_string())
                .filter(|item| !item.is_empty())
                .collect(),
        )
    }

    fn set_list(&mut self, section: Option<&str>, key: &str, sep: &str, value: Vec<String>) {
        set_or_update(self, section, key, &value.join(sep));
    }

    fn has(&self, section: Option<&str>, key: &str) -> bool {
        self.get_from(section, key).is_some()
    }
}

/// Updates the first occurrence of `key` in the first matching section in place,
/// preserving its position and any following duplicates (like the game does).
/// Appends the key to the first matching section if it doesn't exist yet.
///
/// rust-ini's `set` collapses duplicate keys into one and moves the key to the
/// end of the section, which doesn't match how the game updates ini files.
/// The key comparison uses the same case-insensitive matching as reads.
fn set_or_update(ini: &mut Ini, section: Option<&str>, key: &str, value: &str) {
    if let Some(properties) = ini.section_mut(section) {
        for (k, v) in properties.iter_mut() {
            if UniCase::<&str>::from(k) == UniCase::<&str>::from(key) {
                *v = value.to_string();
                return;
            }
        }
    }
    ini.with_section(section).set(key, value);
}

pub trait IniWriterExt {
    fn write_to_string(&self) -> anyhow::Result<String>;
    fn write_to_string_opt(&self, options: ini::WriteOption) -> anyhow::Result<String>;
}

impl IniWriterExt for Ini {
    fn write_to_string(&self) -> anyhow::Result<String> {
        self.write_to_string_opt(ini::WriteOption::default())
    }

    fn write_to_string_opt(&self, options: ini::WriteOption) -> anyhow::Result<String> {
        let mut buf = BufWriter::new(Vec::new());
        self.write_to_opt(&mut buf, options)?;
        let bytes = buf.into_inner()?;
        Ok(String::from_utf8(bytes)?)
    }
}
