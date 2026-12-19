# Local patches to vendored rust-ini

This directory is a **local fork** of [rust-ini](https://github.com/zonyitoo/rust-ini).

- **Upstream base:** commit [`a0aa25c2c4626611113c56d31e20874f6f854644`](https://github.com/zonyitoo/rust-ini/commit/a0aa25c2c4626611113c56d31e20874f6f854644)
  on `master` (2026-08-27; contains the v0.21.3 release plus the UTF-8 BOM handling #149,
  the `mutiline` typo fix #150, multiline-indent write support and the indented-comment
  fix #155). The crate version `0.21.3` on crates.io is *older* than this commit.
- **The delta** against that base is stored as a single unified patch:
  [`vendor/rust-ini.patch`](../rust-ini.patch) (only `Cargo.toml` and `src/lib.rs` differ).
- **Regenerate / verify:** `scripts/update-vendor.sh` re-fetches the base commit, applies
  the patch and syncs the result into this directory; `scripts/update-vendor.sh --check`
  fails if this directory diverges from upstream+patch;
  `scripts/update-vendor.sh --regenerate-patch` rewrites `vendor/rust-ini.patch` from the
  current state of this directory (run after editing the vendored tree, then verify with
  `--check`). All modes need network access.
- The patch is generated per changed file with
  `git diff --no-index --src-prefix= --dst-prefix= a/<file> b/<file>`, with `a/` being the
  upstream base and `b/` this directory (this is what `--regenerate-patch` does). It carries
  no timestamps, so re-vendoring does not rewrite the whole patch file. Files that exist
  only upstream are treated as drift and abort the regeneration; files that exist only in
  this directory are added to the patch as new files.

## Patch list

The commit subjects below are the per-change split of the patch; run
`git log --oneline -- vendor/rust-ini` in the repository for the current commits.

| Patch (commit subject) | What it does | Why / app code depending on it | Upstream |
| --- | --- | --- | --- |
| `fix(ini): fixed clippy warnings` | Clippy/style cleanups, `?` error propagation in the parser | Keeps `cargo clippy` clean for the vendored crate | trivial, could be sent upstream |
| `fix(ini): rename CR variant to LF` | Renames `LineSeparator::CR` (which means `"\n"`) to `LF` | Naming correctness; used by tests via `ini::LineSeparator` | trivial, could be sent upstream |
| `feat(ini): add enabled_merge_duplicate_sections parse option` | New `ParseOption::enabled_merge_duplicate_sections` (default `false`): repeated section headers merge into the existing section instead of appending an unreachable one | Game ini files contain sections that differ only in casing (`[Gameplay]`/`[GamePlay]`); enabled via `game_parse_options()` in `src-tauri/src/utils/ini/mod.rs`, used by `src-tauri/src/commands/ini.rs` (`_ini_load`) | candidate for upstream PR |
| `feat(ini): add enabled_preserve_comments parse option` | New `ParseOption::enabled_preserve_comments` (default `false`): comments (whole-line, inline on keys and section headers, blank lines) are kept in the data model and written back on save; comments of removed keys/sections survive as standalone comment lines | Preserves user comments in `Fallout76*.ini` across load/save; enabled via `game_parse_options()`, written back through `game_write_options()` | invasive (changes `Properties`' internal value type and `remove`/`delete`/`len`/iterator semantics), expect to carry this locally for a while |
| `feat(ini): preserve trailing comments at end of file` | Lines after the last section/key are stored on `Ini` (`trailing_lines`) and written back | Completes comment round-tripping | part of the comments patch above |
| `fix(ini): address vendored rust-ini review findings` | Merge no longer drops the surviving header's inline comment; `Ini::delete` returns all duplicate values and `None` when repeated; `len`/`is_empty` skip deleted sections; iterator `size_hint` lower bound fixed | Correctness of the patches above | part of the patches above |
| `feat(ini): add enabled_discard_duplicate_keys parse option` | New `ParseOption::enabled_discard_duplicate_keys` (default `false`): repeated keys within a section are discarded on parse and the first value wins; comments of a discarded occurrence are kept and attach to the next entry | Duplicate keys are illegal in game ini files; enabled via `game_parse_options()` and `legacy_parse_options()` in `src-tauri/src/utils/ini/mod.rs` | candidate for upstream PR |
| `fix(ini): gate backslash line continuation on enabled_escape` | A backslash directly before a line break only continues the value on the next line when `enabled_escape` is set; with escaping disabled the backslash is verbatim and the line break terminates the value | A value ending in `\` written by `game_write_options()` used to swallow the following line on reload | behavior change: upstream continues regardless of `enabled_escape` (its two multiline tests pinned that and are updated here); worth an upstream PR |
| `feat(ini): add EscapePolicy::StripLineBreaks and use it for game ini files` | New fork-only `EscapePolicy::StripLineBreaks`: escapes nothing but strips `\r`/`\n` from keys, values and section names on write | `game_write_options()` uses it so a value can never span lines and corrupt the file on the next load | fork-only, unlikely to be wanted upstream |
| `fix(ini): skip deleted sections in section accessors and delete` | `section()`/`section_mut()`/`Ini::delete` now return/delete the first not-yet-deleted section with a key instead of only inspecting the first one | Correctness of the comment-preservation patches (deleted sections stay in the data model with their comments) | part of the comments patch above |

## Limitations and edge cases

- **Duplicate keys** (`enabled_discard_duplicate_keys`): the check runs at parse time per
  section instance, so with `enabled_merge_duplicate_sections` disabled, same-named but
  separate sections keep their own keys. The public `Properties::append` can still create
  duplicates programmatically (the app never does). A discarded occurrence's value is lost
  on save (intended); its comments survive and keep their order.
- **Removed keys**: `Properties::remove` clears the value but keeps the entry for its
  comments, and `get`/`contains_key`/`remove` only inspect the first entry of a key. With
  duplicate keys discarded on parse this is unreachable in the app, but it means
  remove-then-`get` on a programmatically duplicated key reports `None` while later
  duplicates still exist.
- **Line continuation** (gated on `enabled_escape`): with escaping disabled, a backslash
  before a line break is verbatim. Keys and quoted values whose endpoints do not include
  the line break keep the previous absorb-until-endpoint behavior. Upstream's
  continuation-without-escape behavior is intentionally changed; its two multiline tests
  were updated to `enabled_escape: true`.
- **`EscapePolicy::StripLineBreaks`**: stripping happens only on write and only for keys,
  values and section names — preserved comment lines are written verbatim. Line breaks in a
  value are silently dropped on the first save; the round-trip is stable afterwards.
  `should_escape()` returns `false` for every character under this policy (stripping is not
  escaping).
- **Deleted sections**: `section()`/`section_mut()`/`delete()` skip deleted duplicates, but
  `entry()`/`or_insert()` still resurrect the *first* duplicate even when it was deleted.

## Notes

- The vendored `Cargo.toml` sets `version = "0.21.3+fork.1"` so `cargo tree` and the
  lockfile make the fork visible. Build metadata is ignored by semver comparison, so a
  `^0.21.3` requirement from another crate in the dependency graph would still match
  (a `0.21.3-fork.1` pre-release would not).
- `.git/`, `.github/`, `Cargo.lock` and `target/` are never vendored — the update script
  strips them from the fetched work tree before comparing or copying, so the vendored
  crate cannot turn into an embedded git repository. Everything else upstream ships
  (`.gitignore`, `LICENSE`, `README.md`, `rustfmt.toml`, `examples/`) is vendored verbatim
  and checked for drift; only `PATCHES.md` exists solely in this directory.
- The fork's own unit tests (`cargo test --manifest-path vendor/rust-ini/Cargo.toml`)
  are not run by `pnpm test` because the vendor is a path dependency, not a workspace
  member — run them manually or in CI when touching this directory, both with default
  features and with the app's features (`--features inline-comment,case-insensitive`);
  some fork tests are feature-gated.
