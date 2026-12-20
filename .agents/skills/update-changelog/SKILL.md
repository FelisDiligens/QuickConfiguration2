---
name: update-changelog
description: Write a new "What's new in vX" section for CHANGELOG.md by comparing develop with main. Use when the user asks to write, update or draft the changelog or release notes.
user-invocable: true
allowed-tools:
  - read_file
  - write_file
  - edit
  - bash
---

# Updating the CHANGELOG

`CHANGELOG.md` is what the app shows in its "What's new?" page on the home screen. It answers one question: "what changed for me as a player?" It does not describe the internals. Every line has to survive the test *"would someone who can't program care about this?"* — the rare exceptions are fixes whose symptom is inherently technical (e.g. the UNC path line in beta.8).

The page fetches the file from the `main` branch at runtime (`src/info.ts`, rendered by `src/views/home/WhatsNew.tsx`), so a new section only reaches users once it is merged there; the GitHub release merely links to the file. It is rendered as plain markdown (markdown-it), so stick to what that handles: bold, links, inline code and blockquotes work, GitHub-only syntax does not.

The newest side of the file is the authoritative style reference. Skim the last two or three sections before writing.

## 1. Gather the changes

```bash
git log --no-merges --format='%h %ad %s' --date=short main..develop
```

`main` holds the last release, `develop` holds unreleased work, so this range is exactly "what's new". Sanity check that `git merge-base main develop` is `main`'s head; if it isn't, the range includes work that already shipped and the sections have to be checked by hand instead.

Then read the bodies of the candidates — the subject line alone regularly hides (or overstates) the user impact:

```bash
git show -s --format='%s%n%n%b' <hash>
```

## 2. Throw away the noise

These never become bullets, no matter how much work they were:

- `refactor:`, `test:`, `docs:`, `ci:`, `chore:`, `style:`, `deploy:` commits, dependency cleanups, formatting and lint work.
- Commits that only touch tests, CI, the ESLint config, agents/docs files or the dev environment (`fix(eslint)`, `fix(tests)`, `feat(eslint)`, `fix(build)`).
- Anything a user cannot see, hear or feel: renamed modules, extracted components, new unit tests, "replace event bus with direct service calls", review follow-ups, hook-rule fixes.

Note that a migration of a shared component is still invisible — only its user-visible consequences (search fields, sortable headers, a snappier list) earn a line.

## 3. Make sure the change is real

New UI text is the most reliable trail to user-facing features, and the easiest way to catch one you'd otherwise miss:

```bash
git diff main..develop -- src/i18n/en.json
```

Use the backend diff for the other half of the picture:

```bash
git diff main..develop --stat -- src-tauri
```

Trace anything unclear back to its commit:

```bash
git log --oneline main..develop -S '<key or string>' -- src
```

Before writing a line, confirm the feature or setting exists in the working tree (`grep` the component). Never write a bullet from a commit subject alone — bodies and follow-up commits often change the behavior, or drop it again.

## 4. Write the section

Pick the heading. The newest section in `CHANGELOG.md` is the last released version and the version bump (`scripts/update-version.sh`) is the maintainer's job, not yours: use the next pre-release number after the newest heading (`beta.8` → `beta.9`) unless `package.json` already contains a newer version, in which case use that. Format is `## What's new in v2.0.0-beta.9` — no date, no link.

Then a one- or two-sentence intro naming the two or three headline changes, followed by bullets:

```
## What's new in v2.0.0-beta.9

This update adds a downloads tab to the mod manager so downloads run in the background, keeps the comments in your ini files when the app saves them, and fixes a few bugs.

- **Added**: A new "Downloads" tab in the mod manager. ...
- **Improved**: Comments in the ini files are kept when the app saves them. ...
- **Fixed**: Resource list showing the entries of the previously selected profile ...
- Updated dependencies
```

Conventions:

- Labels in this order: **Added**, **Improved**, **Fixed**, **Updated** (dependencies), **Removed**. Only use the ones you need.
- **Added** and **Improved** are written as statements ("The mod list is now keyboard-navigable"), **Fixed** as the symptom from the user's side ("Page content briefly jumping down when hovering a color preset orb").
- Explain a changed behavior instead of just naming it: "Finished downloads now wait in the downloads tab until you install them, instead of immediately opening the installation dialog."
- Keep sentences short and free of code vocabulary — but don't dumb down a technical fix into something untrue. "Read-only ini files being silently replaced on Linux when saving" is fine.
- Only Windows and Linux exist as far as the reader is concerned: there are no macOS builds, so never mention macOS. macOS code paths exist only because the maintainer develops on a Mac now and then; leave them out even when a fix touches them.
- Mention when something only works under conditions, and put the explanation in a `> \*` footnote at the end of the section (see beta.8).
- Credit outside contributors when a commit came from a fork PR (`git log main..develop --merges`, check the `Merge pull request #N from <user>/...` line) with a profile link: `(Thanks to [waitingmoon](https://github.com/waitingmoon)!)`.
- Close with `- Updated dependencies` when dependencies actually moved. There is no stock closing line otherwise: repeating the same "lots of code cleanup" sentence in every section reads like filler, so skip it or word it differently (the maintainer sometimes acknowledges that with a dry "once again").

## 5. Check and hand off

- Re-read every bullet against the commit and the code it describes; drop or reword anything you can't point at.
- The section goes above the newest one. Never rewrite, reorder or "fix" older sections.
- `CHANGELOG.md` is edited by hand and is deliberately not prettier-formatted: do not run the formatter over it, and if it shows up modified in `git status`, treat that change as intentional.
- Do not bump the version, do not edit `CHANGELOG.md` beyond the new section, and do not commit or push unless the user asks.
- Report which commits you turned into bullets and which you dropped as internal, so the maintainer can spot something you filtered out wrongly.
