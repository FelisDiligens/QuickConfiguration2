use std::path::Path;

use super::{APPIMAGE_REMOVED_ENV_VARS, without_appdir_paths};

#[test]
fn without_appdir_paths_keeps_paths_outside_appdir() {
    let appdir = Path::new("/opt/app");
    let value = Some("/usr/bin:/opt/other/bin".as_ref());
    let result = without_appdir_paths(value, appdir);
    assert!(result.is_some());
    assert_eq!(result.unwrap().to_string_lossy(), "/usr/bin:/opt/other/bin");
}

#[test]
fn without_appdir_paths_removes_paths_inside_appdir() {
    let appdir = Path::new("/opt/app");
    let value = Some("/opt/app/bin:/usr/bin:/opt/app/other".as_ref());
    let result = without_appdir_paths(value, appdir);
    assert!(result.is_some());
    assert_eq!(result.unwrap().to_string_lossy(), "/usr/bin");
}

#[test]
fn without_appdir_paths_removes_all_paths_when_all_are_inside_appdir() {
    let appdir = Path::new("/opt/app");
    let value = Some("/opt/app/bin".as_ref());
    let result = without_appdir_paths(value, appdir);
    assert!(result.is_some());
    assert_eq!(result.unwrap().to_string_lossy(), "");
}

#[test]
fn without_appdir_paths_returns_none_for_missing_value() {
    let result = without_appdir_paths(None, Path::new("/opt/app"));
    assert!(result.is_none());
}

#[test]
fn without_appdir_paths_keeps_paths_with_similar_prefix() {
    let appdir = Path::new("/opt/app");
    let value = Some("/opt/application:/usr/bin".as_ref());
    let result = without_appdir_paths(value, appdir);
    assert!(result.is_some());
    assert_eq!(
        result.unwrap().to_string_lossy(),
        "/opt/application:/usr/bin"
    );
}

#[test]
fn appimage_removed_env_vars_are_the_appimage_runtime_variables() {
    assert!(APPIMAGE_REMOVED_ENV_VARS.contains(&"APPDIR"));
    assert!(APPIMAGE_REMOVED_ENV_VARS.contains(&"LD_PRELOAD"));
    assert!(APPIMAGE_REMOVED_ENV_VARS.contains(&"TEXTDOMAIN"));
    assert!(!APPIMAGE_REMOVED_ENV_VARS.contains(&"PATH"));
    assert!(!APPIMAGE_REMOVED_ENV_VARS.contains(&"XDG_DATA_DIRS"));
}
