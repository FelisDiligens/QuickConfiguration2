#!/bin/bash

# Re-vendors rust-ini: clones upstream, checks out the base commit, applies our local
# patch (vendor/rust-ini.patch) and syncs the result into vendor/rust-ini/.
#
# Usage:
#   ./scripts/update-vendor.sh           re-vendor from upstream + patch
#   ./scripts/update-vendor.sh --check   verify only: fail if vendor/rust-ini/ diverges
#                                         from upstream + patch (run this in CI or after
#                                         editing the vendored tree)
#
# See vendor/rust-ini/PATCHES.md for the list of local patches and the upstream base.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
UPSTREAM_REPO="https://github.com/zonyitoo/rust-ini.git"
# Upstream commit the vendored copy is based on (see vendor/rust-ini/PATCHES.md)
UPSTREAM_COMMIT="a0aa25c2c4626611113c56d31e20874f6f854644"
PATCH_FILE="$ROOT/vendor/rust-ini.patch"
VENDOR_DIR="$ROOT/vendor/rust-ini"

# Local-only files/dirs in the vendored copy that are not derived from upstream
EXCLUDES=(--exclude=.git --exclude=.github --exclude=.gitignore --exclude=target --exclude=Cargo.lock --exclude=PATCHES.md)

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
git clone --quiet "$UPSTREAM_REPO" "$WORK/upstream"
git -C "$WORK/upstream" checkout --quiet "$UPSTREAM_COMMIT"
git -C "$WORK/upstream" apply "$PATCH_FILE"
rm -rf "$WORK/upstream/.github"

if [ "$CHECK_ONLY" = 1 ]; then
    echo "Checking $VENDOR_DIR against upstream + patch ..."
    if diff -r "${EXCLUDES[@]}" "$WORK/upstream" "$VENDOR_DIR"; then
        echo "OK: vendor/rust-ini matches upstream $UPSTREAM_COMMIT + vendor/rust-ini.patch"
    else
        echo "ERROR: vendor/rust-ini diverges from upstream + patch." >&2
        echo "       Re-run scripts/update-vendor.sh to re-vendor, or regenerate vendor/rust-ini.patch." >&2
        exit 1
    fi
else
    echo "Syncing into $VENDOR_DIR ..."
    find "$VENDOR_DIR" -mindepth 1 -maxdepth 1 \
        ! -name .gitignore ! -name PATCHES.md ! -name target \
        -exec rm -rf {} +
    cp -r "$WORK/upstream/." "$VENDOR_DIR/"
    echo "Done. vendor/rust-ini is now upstream $UPSTREAM_COMMIT + vendor/rust-ini.patch"
fi
