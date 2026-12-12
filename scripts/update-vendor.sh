#!/bin/bash

# Re-vendors rust-ini: fetches the upstream base commit, applies our local patch
# (vendor/rust-ini.patch) and syncs the result into vendor/rust-ini/.
#
# Usage:
#   ./scripts/update-vendor.sh           re-vendor from upstream + patch
#   ./scripts/update-vendor.sh --check   verify only: fail if vendor/rust-ini/ diverges
#                                        from upstream + patch (run after editing the
#                                        vendored tree)
#
# Both modes need network access to github.com. Only the base commit is fetched
# (shallow, no history), so a run stays fast.
#
# See vendor/rust-ini/PATCHES.md for the list of local patches and the upstream base.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
UPSTREAM_REPO="https://github.com/zonyitoo/rust-ini.git"
# Upstream commit the vendored copy is based on (see vendor/rust-ini/PATCHES.md)
UPSTREAM_COMMIT="a0aa25c2c4626611113c56d31e20874f6f854644"
PATCH_FILE="$ROOT/vendor/rust-ini.patch"
VENDOR_DIR="$ROOT/vendor/rust-ini"

# Not taken from upstream and stripped from the fetched work tree before it is compared
# or copied. `.git` in particular would turn the vendored crate into an embedded
# repository, which git would silently record as a gitlink. `.github` holds upstream's
# CI configuration, which has no business in our tree.
NOT_VENDORED=(.git .github Cargo.lock target)

# Only present in the vendored copy, so it is ignored when comparing. Everything else
# upstream ships (including .gitignore, LICENSE, README.md, rustfmt.toml, examples/) is
# vendored verbatim and therefore checked for drift.
LOCAL_ONLY=(PATCHES.md)

# Excludes for the recursive diff, derived from both lists above
DIFF_EXCLUDES=()
for name in "${NOT_VENDORED[@]}" "${LOCAL_ONLY[@]}"; do
    DIFF_EXCLUDES+=("--exclude=$name")
done

CHECK_ONLY=0
if [ "${1:-}" = "--check" ]; then
    CHECK_ONLY=1
elif [ $# -gt 0 ]; then
    echo "Usage: $0 [--check]" >&2
    exit 2
fi

WORK="$ROOT/src-tauri/target/update-vendor-work.$$"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK"

echo "Fetching upstream rust-ini @ $UPSTREAM_COMMIT ..."
git init --quiet "$WORK/upstream"
if ! git -C "$WORK/upstream" fetch --quiet --depth 1 "$UPSTREAM_REPO" "$UPSTREAM_COMMIT"; then
    echo "Shallow fetch by commit failed, falling back to a full clone ..." >&2
    rm -rf "$WORK/upstream"
    git clone --quiet "$UPSTREAM_REPO" "$WORK/upstream"
fi
git -C "$WORK/upstream" checkout --quiet "$UPSTREAM_COMMIT"
git -C "$WORK/upstream" apply "$PATCH_FILE"

for name in "${NOT_VENDORED[@]}"; do
    rm -rf "$WORK/upstream/$name"
done

if [ "$CHECK_ONLY" = 1 ]; then
    echo "Checking $VENDOR_DIR against upstream + patch ..."
    if diff -r "${DIFF_EXCLUDES[@]}" "$WORK/upstream" "$VENDOR_DIR"; then
        echo "OK: vendor/rust-ini matches upstream $UPSTREAM_COMMIT + vendor/rust-ini.patch"
    else
        echo "ERROR: vendor/rust-ini diverges from upstream + patch." >&2
        echo "       Re-run scripts/update-vendor.sh to re-vendor, or regenerate vendor/rust-ini.patch." >&2
        exit 1
    fi
else
    echo "Syncing into $VENDOR_DIR ..."
    keep=()
    for name in "${LOCAL_ONLY[@]}"; do
        keep+=("!" "-name" "$name")
    done
    find "$VENDOR_DIR" -mindepth 1 -maxdepth 1 "${keep[@]}" -exec rm -rf {} +
    cp -r "$WORK/upstream/." "$VENDOR_DIR/"
    echo "Done. vendor/rust-ini is now upstream $UPSTREAM_COMMIT + vendor/rust-ini.patch"
fi
