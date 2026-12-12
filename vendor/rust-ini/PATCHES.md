# Local patches to vendored rust-ini

This directory is a **local fork** of [rust-ini](https://github.com/zonyitoo/rust-ini).

- **Upstream base:** commit [`a0aa25c2c4626611113c56d31e20874f6f854644`](https://github.com/zonyitoo/rust-ini/commit/a0aa25c2c4626611113c56d31e20874f6f854644)
  on `master` (2026-08-27; contains the v0.21.3 release plus the UTF-8 BOM handling #149,
  the `mutiline` typo fix #150, multiline-indent write support and the indented-comment
  fix #155). The crate version `0.21.3` on crates.io is *older* than this commit.
- **The delta** against that base is stored as a single unified patch:
  [`vendor/rust-ini.patch`](../rust-ini.patch) (only `Cargo.toml` and `src/lib.rs` differ).
- **Regenerate / verify:** `scripts/update-vendor.sh` re-clones upstream, applies the
  patch and syncs the result into this directory; `scripts/update-vendor.sh --check`
  fails if this directory diverges from upstream+patch.
- The per-change commits in this repository's git history (listed below) are the
  reviewable, upstreamable split of the patch.

## Patch list

| Patch (commit) | What it does | Why / app code depending on it | Upstream |
| --- | --- | --- | --- |
| `8928bcb` fix(ini): fixed clippy warnings | Clippy/style cleanups, `?` error propagation in the parser | Keeps `cargo clippy` clean for the vendored crate | trivial, could be sent upstream |
| `be2de01` fix(ini): rename CR variant to LF | Renames `LineSeparator::CR` (which means `"\n"`) to `LF` | Naming correctness; used by tests via `ini::LineSeparator` | trivial, could be sent upstream |
| `41bceb2` feat(ini): add enabled_merge_duplicate_sections parse option | New `ParseOption::enabled_merge_duplicate_sections` (default `false`): repeated section headers merge into the existing section instead of appending an unreachable one | Game ini files contain sections that differ only in casing (`[Gameplay]`/`[GamePlay]`); enabled via `game_parse_option()` in `src-tauri/src/utils/ini/mod.rs`, used by `src-tauri/src/commands/ini.rs` (`_ini_load`) | candidate for upstream PR |
| `a13b0a7` feat(ini): add enabled_preserve_comments parse option | New `ParseOption::enabled_preserve_comments` (default `false`): comments (whole-line, inline on keys and section headers, blank lines) are kept in the data model and written back on save; comments of removed keys/sections survive as standalone comment lines | Preserves user comments in `Fallout76*.ini` across load/save; enabled via `game_parse_option()` | invasive (changes `Properties`' internal value type and `remove`/`delete`/`len`/iterator semantics), expect to carry this locally for a while |
| `0fe5c82` feat(ini): preserve trailing comments at end of file | Lines after the last section/key are stored on `Ini` (`trailing_lines`) and written back | Completes comment round-tripping | part of the comments patch above |
| `d61164e` fix(ini): address vendored rust-ini review findings | Merge no longer drops the surviving header's inline comment; `Ini::delete` returns all duplicate values and `None` when repeated; `len`/`is_empty` skip deleted sections; iterator `size_hint` lower bound fixed | Correctness of the patches above | part of the patches above |

## Notes

- The vendored `Cargo.toml` sets `version = "0.21.3-fork.1"` so `cargo tree`/the lockfile
  make the fork visible (path dependencies ignore it functionally).
- `Cargo.lock`, `target/` and `.github/` are intentionally not vendored (see `.gitignore`);
  the app's lockfile is `src-tauri/Cargo.lock`.
- The fork's own unit tests (`cargo test --manifest-path vendor/rust-ini/Cargo.toml`)
  are not run by `pnpm test` because the vendor is a path dependency, not a workspace
  member — run them manually or in CI when touching this directory.
