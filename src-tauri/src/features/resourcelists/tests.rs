#![cfg(test)]

use crate::features::resourcelists::ResourceList;
use crate::utils::ini::IniAccessors;
use ini::Ini;

#[test]
fn test_resource_list_append_1() {
    let mut list = ResourceList::new(&["A.ba2", "B.ba2", "C.ba2"]);
    list.append(vec!["B.ba2".to_string(), "D.ba2".to_string()].into_iter());
    assert_eq!(list.resources, &["A.ba2", "B.ba2", "C.ba2", "D.ba2"]);
}

#[test]
fn test_resource_list_append_2() {
    let mut list = ResourceList::new(&["A.ba2", "B.ba2", "C.ba2"]);
    list.append(
        vec![
            "B.ba2".to_string(),
            "D.ba2".to_string(),
            "B.ba2".to_string(),
        ]
        .into_iter(),
    );
    assert_eq!(list.resources, &["A.ba2", "B.ba2", "C.ba2", "D.ba2"]);
}

#[test]
fn test_resource_list_prepend_1() {
    let mut list = ResourceList::new(&["B.ba2", "C.ba2", "D.ba2"]);
    list.prepend(vec!["A.ba2".to_string(), "B.ba2".to_string()].into_iter());
    assert_eq!(list.resources, &["A.ba2", "B.ba2", "C.ba2", "D.ba2"]);
}

#[test]
fn test_resource_list_prepend_2() {
    let mut list = ResourceList::new(&["A.ba2", "B.ba2", "C.ba2", "D.ba2"]);
    list.prepend(vec!["B.ba2".to_string(), "C.ba2".to_string()].into_iter());
    assert_eq!(list.resources, &["B.ba2", "C.ba2", "A.ba2", "D.ba2"]);
}

#[test]
fn test_resource_list_prepend_3() {
    let mut list = ResourceList::new(&["A.ba2", "B.ba2", "C.ba2"]);
    list.prepend(
        vec![
            "B.ba2".to_string(),
            "C.ba2".to_string(),
            "B.ba2".to_string(),
        ]
        .into_iter(),
    );
    assert_eq!(list.resources, &["B.ba2", "C.ba2", "A.ba2"]);
}

#[test]
fn test_resource_list_remove_many_1() {
    let mut list = ResourceList::new(&["A.ba2", "B.ba2", "C.ba2", "D.ba2"]);
    list.remove_many(&["B.ba2".to_string(), "C.ba2".to_string()]);
    assert_eq!(list.resources, &["A.ba2", "D.ba2"]);
}

#[test]
fn test_resource_list_switch_ini_keys_1() {
    // Switching from the default key to sResourceIndexFileList must move the list, so that
    // saving the ini file persists it under the new key (and not under both):
    let mut ini = Ini::new();
    let mut list = ResourceList::new(&["A.ba2", "B.ba2"]);
    list.save_to_ini(&mut ini, Some("Archive"), "sResourceArchive2List");

    list.switch_ini_keys(
        &mut ini,
        Some("Archive"),
        "sResourceArchive2List",
        "sResourceIndexFileList",
    );

    assert_eq!(
        ini.string(Some("Archive"), "sResourceIndexFileList")
            .as_deref(),
        Some("A.ba2,B.ba2")
    );
    assert!(!ini.has(Some("Archive"), "sResourceArchive2List"));
    assert_eq!(list.resources, &["A.ba2", "B.ba2"]);
}

#[test]
fn test_resource_list_switch_ini_keys_2() {
    // If the new key already holds a list, both are merged instead of overwriting it:
    let mut ini = Ini::new();
    let mut list = ResourceList::new(&["B.ba2"]);
    list.save_to_ini(&mut ini, Some("Archive"), "sResourceArchive2List");
    ResourceList::new(&["A.ba2", "B.ba2"]).save_to_ini(
        &mut ini,
        Some("Archive"),
        "sResourceIndexFileList",
    );

    list.switch_ini_keys(
        &mut ini,
        Some("Archive"),
        "sResourceArchive2List",
        "sResourceIndexFileList",
    );

    assert_eq!(
        ini.string(Some("Archive"), "sResourceIndexFileList")
            .as_deref(),
        Some("A.ba2,B.ba2")
    );
    assert!(!ini.has(Some("Archive"), "sResourceArchive2List"));
    assert_eq!(list.resources, &["A.ba2", "B.ba2"]);
}
