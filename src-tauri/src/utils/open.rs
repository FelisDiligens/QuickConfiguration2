/// The expectations are global, therefore tests using `fs_util` need to be synchronized.
#[cfg(test)]
pub static MOCK_MUTEX: std::sync::Mutex<()> = std::sync::Mutex::new(());

#[cfg_attr(test, mockall::automock, allow(unused))]
mod inner {
    use std::io;

    use cfg_if::cfg_if;

    #[cfg(not(target_os = "windows"))]
    use duct::cmd;

    #[cfg(target_os = "linux")]
    fn without_appimage_paths(
        variable: &str,
        appdir: &std::path::Path,
    ) -> Option<std::ffi::OsString> {
        let value = std::env::var_os(variable)?;
        let paths = std::env::split_paths(&value)
            .filter(|path| !path.starts_with(appdir))
            .collect::<Vec<_>>();
        std::env::join_paths(paths).ok()
    }

    #[cfg(target_os = "windows")]
    use windows::{
        Win32::Foundation::HWND,
        Win32::UI::Shell::ShellExecuteW,
        Win32::UI::WindowsAndMessaging::SW_SHOW,
        core::{PCWSTR, w},
    };

    #[cfg(target_os = "windows")]
    pub fn open_path_with_shell_execute(path: &str) -> windows_result::Result<()> {
        unsafe {
            let path = path
                .encode_utf16()
                .chain(std::iter::once(0u16))
                .collect::<Vec<u16>>();

            let result = ShellExecuteW(
                HWND(0),
                w!("open"),
                PCWSTR(path.as_ptr()),
                w!(""),
                w!(""),
                SW_SHOW,
            );

            // "If the function succeeds, it returns a value greater than 32."
            if result.0 <= 32 {
                return Err(windows_result::Error::from_hresult(
                    windows_result::HRESULT(result.0 as i32),
                ));
            }
        }
        Ok(())
    }

    /// Opens the given path with the file manager.
    pub fn open_path(path: &str) -> io::Result<()> {
        cfg_if! {
            if #[cfg(target_os = "linux")] {
                if crate::info::is_appimage() {
                    // AppImage exports its bundled runtime paths and library overrides to
                    // child processes. If xdg-open starts Steam, those overrides can leak
                    // into Steam and subsequently into Proton and the game.
                    let appdir = std::env::var_os("APPDIR").map(std::path::PathBuf::from);
                    let mut command = if std::path::Path::new("/usr/bin/xdg-open").is_file() {
                        cmd!("/usr/bin/xdg-open", path)
                    } else {
                        cmd!("xdg-open", path)
                    };

                    for variable in [
                        "APPDIR",
                        "APPIMAGE",
                        "ARGV0",
                        "OWD",
                        "APPIMAGE_BUNDLE_XDG_OPEN",
                        "LD_LIBRARY_PATH",
                        "LD_PRELOAD",
                        "GDK_PIXBUF_MODULE_FILE",
                        "GIO_MODULE_DIR",
                        "GI_TYPELIB_PATH",
                        "GSETTINGS_SCHEMA_DIR",
                        "GST_PLUGIN_SYSTEM_PATH_1_0",
                        "GST_PLUGIN_SYSTEM_PATH",
                        "GTK_DATA_PREFIX",
                        "GTK_EXE_PREFIX",
                        "GTK_IM_MODULE_FILE",
                        "GTK_PATH",
                        "GTK_THEME",
                        "PERLLIB",
                        "PYTHONHOME",
                        "PYTHONPATH",
                        "QT_PLUGIN_PATH",
                        "TEXTDOMAINDIR",
                        "TEXTDOMAIN",
                    ] {
                        command = command.env_remove(variable);
                    }

                    // Preserve the user's normal search/data paths instead of replacing
                    // them with hard-coded defaults; remove only entries inside APPDIR.
                    if let Some(appdir) = appdir {
                        for variable in ["PATH", "XDG_DATA_DIRS"] {
                            if let Some(value) = without_appimage_paths(variable, &appdir) {
                                command = command.env(variable, value);
                            }
                        }
                    }

                    command.run()?;
                } else {
                    cmd!("xdg-open", path).run()?;
                }
            } else if #[cfg(target_os = "windows")] {
                // cmd!("explorer", path).run()?; // Exits with status code 1 for some reason even if the folder exists...
                // cmd!("cmd.exe", "/c", "start", "", path).run()?; // Works, but hacky
                open_path_with_shell_execute(path)?;
            } else if #[cfg(target_os = "macos")] {
                cmd!("open", path).run()?;
            } else {
                unimplemented!("OS not supported!");
            }
        }
        Ok(())
    }
}

#[cfg(not(test))]
pub use inner::*;
#[cfg(test)]
pub use mock_inner::*;
