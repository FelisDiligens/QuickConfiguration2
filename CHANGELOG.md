## What's new in v2.0.0-beta.9

This update adds a downloads tab to the mod manager so downloads run in the background, keeps the comments in your ini files when the app saves them, and fixes a few bugs.

- **Added**: A new "Downloads" tab in the mod manager. Downloads (e.g. from NexusMods "Mod Manager Download" links) now run in the background, several at a time, while you keep using the app.
- **Added**: Finished downloads now wait in the downloads tab until you install them, instead of immediately opening the installation dialog. You can also cancel a running download, delete it, or show the file in its folder there.
- **Added**: The app remembers which NexusMods download server (CDN) you picked. You can clear that choice in the mod manager settings.
- **Added**: A "Remove deleted files" button in the downloads tab, which cleans up download entries whose file no longer exists.
- **Added**: Search fields in the downloads tab and the resource list tab.
- **Added**: The mod order, resource list and downloads tables can be sorted by clicking a column header.
- **Improved**: Comments in the ini files are kept when the app saves them. Before, every save removed all comments, including the ones that mods add to `Custom.ini`. (Thanks to [soredake](https://github.com/soredake)!)
- **Improved**: Saving a setting only changes that one value now and leaves the rest of the file alone (key order, duplicate keys), just like the game does.
- **Improved**: The ini files are written in a way that an interrupted save can't leave a half-written file behind.
- **Improved**: Settings on the tweaks page are written to the ini files immediately now, instead of after a short delay.
- **Improved**: Enabling or disabling a single mod no longer refreshes the whole mod list, so the list should feel faster if you have many mods installed.
- **Improved**: Repeated errors no longer stack up identical notifications, but update the one that's already showing.
- **Fixed**: Resource list showing the entries of the previously selected profile after switching profiles.
- **Fixed**: Download list and installation dialog not showing the file version when updating a mod or installing through a "Mod Manager Download" link.
- **Fixed**: Read-only ini files being silently replaced on Linux when saving. This also makes the "bypass read-only state when saving" setting work there.
- **Fixed**: The "Reset to default" and "Set recommended resolution" buttons on the Pip-Boy page setting the wrong height. (Thanks to [waitingmoon](https://github.com/waitingmoon)!)
- **Fixed**: Screenshot thumbnails piling up as duplicates in the gallery. They now live in a separate "Thumbnails" folder, and the old copies in the game's Photos folder are cleaned up.
- And also, once again, lots of code cleanup.

## What's new in v2.0.0-beta.8

This update lets you update outdated mods with one click\*, speeds up deployment for mod folders outside the game folder, makes the migration from v1 recoverable, improves performance, and fixes some bugs.

- **Added**: Outdated mods can now be updated with one click from the mod list and the outdated mods popup\*.
- **Added**: The mod update check now also detects when a newer file version of an already installed mod is available on NexusMods.
- **Added**: Comparing files before copying when deploying mods. This may speed up deployment in some situations. Can be enabled/disabled in the mod manager settings.
- **Added**: Notifications for deploying/removing mods and for resource list actions (remove non-existing archives, add unlisted archives, remove game archives) now show how many items were affected and how long it took.
- **Improved**: Migrating mods from v1 is now recoverable - if the migration fails, your old mods should stay untouched and you can simply retry.
- **Improved**: The tweaks page should react faster when changing settings now.
- **Improved**: The performance of the mod list should be improved now.
- **Improved**: The mod details side panel debounces its changes which makes typing less sluggish (especially if many mods are installed).
- **Improved**: Removed the animation when switching tabs in the tweaks page, mod manager and Pip-Boy customization page.
- **Improved**: The endorsement state in the mod order is now shown as thumbs up/down icons (question mark for "undecided") instead of text.
- **Fixed**: Deploying mods no longer creates `.old` backup files when two mods deploy the same file (the file is overwritten instead).
- **Fixed**: Migrating legacy mods with a missing or invalid game/mods path now shows a helpful error message instead of failing with an I/O error.
- **Fixed**: Hardlink failing on Linux without fallback to copying (os error 18).
- **Fixed**: Resource list table not updating metadata (file size, mod title, etc.) after deploying mods.
- **Fixed**: Page content briefly jumping down when hovering a color preset orb in the Pip-Boy view.
- **Fixed**: Infinite loading animation when an error occurred while loading the mods (regression from a previous update).
- **Fixed**: "The mods folder does not exist" error message showing in the mod manager.
- **Fixed**: UNC paths (`\\?\C:\...`) getting mangled. (You may have to fix your mods path in the profile settings manually).
- And also lots of code cleanup.

> \* **Important:** The direct update only works if a URL has been entered for the mod. It also requires a NexusMods premium subscription. Otherwise it just opens the browser.

## What's new in v2.0.0-beta.7

This update adds new toolbar buttons to the gallery, makes the mod table keyboard-navigable, and fixes a few bugs:

- **Added**: Toolbar buttons in the gallery (Open screenshot, open screenshot folder, delete screenshot, zoom in, zoom out)
- **Improved**: Mod table is now keyboard-navigable (Arrow up/down to focus mod, Alt+Arrow up/down to reorder mod, Enter/Space to select mod and open side bar, Delete/Backspace to delete a focused mod)
- **Improved**: Show endorsement state (Endorsed/Abstained/Undecided) instead of Yes/No in the mod table
- **Improved**: Added some labels, landmarks and button pressed states for screen readers
- **Fixed**: Loading mod information of a hidden mod from NexusMods API ([Issue #6 - BUG: missing field name at line 1 column 625](https://github.com/FelisDiligens/QuickConfiguration2/issues/6))
- **Fixed**: Block tweaks, pipboy, and mods view from loading if the profile is not setup correctly. Instead it shows a more helpful error message. Might prevent OS error 123 ("ERROR_INVALID_NAME").
- Updated dependencies

## What's new in v2.0.0-beta.6

This update adds two new settings for the ini files and fixes a few I/O errors:

- **Added**: Setting to make ini files read-only
- **Added**: Setting to bypass read-only state when saving ini files (If the ini files are set read-only, this setting allows the app to save them anyways)
- **Improved**: Prevent creating mods with invalid folder names
- **Fixed**: OS error 5 ("ERROR_ACCESS_DENIED") when attempting to overwrite read-only ini files
- **Fixed**: OS error 17 ("ERROR_NOT_SAME_DEVICE") when deploying mods from a different hard drive

## What's new in v2.0.0-beta.5

This update adds the option to select an existing mod to update when installing a mod (through file/folder selection, drag and drop, or mod manager download from NexusMods).
It also improves the performance of the file tree picker, so installing mods with a ton of files should be smoother.

On Windows, users should no longer see a console window popup when extracting archives (e.g. while installing mods).
Also, Linux users using [AppManager](https://github.com/kem-a/AppManager) should now be able to install the AppImage without error messages.

- **Added**: Option to update an existing mod in the installing mod dialog
- **Improved**: Order files alphabetically in the file selector tree in the installing mod dialog
- **Improved**: Performance in the file selector tree in the installing mod dialog
- **Improved**: Readme / text file buttons have proper gaps and maximum height in the installing mod dialog
- **Fixed**: Console window spawning on Windows when creating/extracting archives
- **Fixed**: Broken .DirIcon symlink in AppImage on Linux (upstream fix: [tauri-apps/tauri#15110](https://github.com/tauri-apps/tauri/issues/15110))
- Updated Cargo and npm dependencies

## What's new in v2.0.0-beta.4

This update should fix issues with extracting RAR archives:

- **Updated**: Bundling 7z instead of 7za for UnRAR support on Windows.
- **Added**: More helpful error message if RAR archives cannot be extracted.
- **Added**: Fallback to WinRAR to extract RAR archives if it is installed and 7-Zip doesn't support RAR extraction.
- **Fixed**: If Windows was installed on a different drive than `C:`, then Steam should be found now.

## What's new in v2.0.0-beta.3

This update adds new game settings, automatic translation downloads and some smaller bug fixes:

- **Added**: New game settings (throwing arc, item scrap prompts, locked item use, map region names)
- **Added**: Automatic download of translations on app start (opt-out)
- **Added**: Button to show custom resolution picker
- **Fixed**: Show that deployment is necessary when reordering mods
- **Fixed**: Create the `languages` folder when opening the translation folder from the app instead of displaying an error
- **Fixed**: Prevent a possible race condition when saving profiles and settings which might have caused corruption / data loss
- **Fixed**: Disable autocomplete suggestions on input fields
- **Fixed**: Empty mods path was not set when game path was changed in the profile editing dialog in some situations

## What's new in v2.0.0-beta.2

A small bug fix update:

- **Added**: "Remove game's archives" button in the resource list tab.
- **Fixed**: Switching the resource list in the mod manager should now switch it in the `Fallout76Custom.ini` file instead of leaving duplicates.
- **Fixed**: The toast message that an update is available should no longer be shown on start, unless there really is an update.
- **Fixed**: The resource list tab might not have refreshed the list properly when the number of items didn't change.

## What's new in v2.0.0-beta.1

This is the first beta release of version 2, a complete rewrite of the old Quick Configuration.

**New Features & Improvements**

- **Mod Manager:**
  - Redesigned mod order tab (new search bar, improved installation/import dialogs)
  - Overhauled resource list tab (displays associated mod title, file size, and whether the \*.ba2 file exists)
  - Multiple BA2 archives can be managed per mod now
  - Config files preserved (no longer overwritten)
  - Resource lists in ini file respected (no longer overwritten)
  - Additional Archive2 actions (create, extract, auto-bundle archives)
- **Linux:**
  - Native builds for Steam Deck and Linux (\*.AppImage recommended)
  - Full support and feature parity with Windows
  - Automatic detection of game installation and config paths
- **UI/UX:** Modernized, high DPI support, web-based interface
- **Translations:** Changed from XML to JSON format
- **Security:** Cryptographically signed updates
- **CI/CD:** GitHub Actions pipeline for automated and consistent release builds
- And more...

**Regressions & Removals**

- **Mod Manager:**
  - Drag-and-drop requires a new window due to technical limitations
  - Removed automatic bundling of archives (manual bundling via Archive2 menu in mod manager possible)
- **Custom Tweaks:** Removed custom tweaks page (please edit `.ini` files directly)
- **Gallery:** Limited to photos/screenshots (other features unavailable, e.g. custom folder paths)
- **Windows:** Dropped support for Windows 7 (Windows 10 untested, Windows 11 recommended)
- **Backups:** Removed automatic `.ini` backups (manual backups recommended)

**Compatibility**

- Drop-in replacement for v1.12.9 (most settings carried over)

For more details about the changes, see this wiki article: [What changed?](https://github.com/FelisDiligens/QuickConfiguration2/wiki/What-changed)
