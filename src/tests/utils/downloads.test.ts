import type { Download, ManagedMod } from "@/commands/bindings";
import type { OngoingDownload } from "@/services/downloads";
import {
  findModKeyForDownload,
  formatDownloadDate,
  resolveModKeyForDownload,
  sortDownloadRows,
} from "@/utils/downloads";

function makeOngoing(
  id: string,
  startedAt: number,
  overrides: Partial<OngoingDownload> = {},
): OngoingDownload {
  return { id, url: `https://example.com/${id}`, startedAt, ...overrides };
}

function makeDownload(
  id: string,
  downloadedDate: string,
  overrides: Partial<Download> = {},
): Download {
  return {
    id,
    fileName: `${id}.7z`,
    filePath: `/downloads/${id}.7z`,
    sha256sum: "abc123",
    downloadedDate,
    status: "downloaded",
    source: null,
    ...overrides,
  };
}

describe("sortDownloadRows", () => {
  it("returns an empty array for empty inputs", () => {
    expect(sortDownloadRows([], [])).toEqual([]);
  });

  it("lists ongoing downloads first, most recently started first", () => {
    const older = makeOngoing("older", 1000);
    const newer = makeOngoing("newer", 2000);
    const rows = sortDownloadRows([older, newer], []);
    expect(rows.map((r) => r.download.id)).toEqual(["newer", "older"]);
    expect(rows.every((r) => r.kind === "ongoing")).toBe(true);
  });

  it("lists completed downloads after ongoing ones, newest first", () => {
    const ongoing = makeOngoing("ongoing", 3000);
    const old = makeDownload("old", "2026-11-28T10:00:00+02:00");
    const recent = makeDownload("recent", "2026-11-30T19:20:51+02:00");
    const rows = sortDownloadRows([ongoing], [old, recent]);
    expect(rows.map((r) => r.download.id)).toEqual([
      "ongoing",
      "recent",
      "old",
    ]);
    expect(rows.map((r) => r.kind)).toEqual([
      "ongoing",
      "completed",
      "completed",
    ]);
  });

  it("does not mutate the input arrays", () => {
    const ongoing = [makeOngoing("a", 1), makeOngoing("b", 2)];
    const downloads = [
      makeDownload("c", "2026-11-28T10:00:00+02:00"),
      makeDownload("d", "2026-11-30T10:00:00+02:00"),
    ];
    const ongoingBefore = [...ongoing];
    const downloadsBefore = [...downloads];
    sortDownloadRows(ongoing, downloads);
    expect(ongoing).toEqual(ongoingBefore);
    expect(downloads).toEqual(downloadsBefore);
  });
});

describe("formatDownloadDate", () => {
  it("formats an RFC3339 date string like Date.toLocaleString", () => {
    const date = "2026-11-30T19:20:51+02:00";
    expect(formatDownloadDate(date)).toBe(new Date(date).toLocaleString());
  });
});

function createMod(overrides: Partial<ManagedMod> = {}): ManagedMod {
  return {
    key: "mod-key",
    title: "title",
    folderName: "folder",
    version: "1.0",
    url: "",
    notes: "",
    enabled: true,
    options: { rootFolder: "" },
    ...overrides,
  };
}

const nexusSource = {
  nexusMods: { gameDomain: "fallout76", gameScopedId: 42, fileId: 123 },
};

describe("findModKeyForDownload", () => {
  it("returns undefined when the download has no source", () => {
    const download = makeDownload("d1", "2026-11-30T19:20:51+02:00");
    expect(findModKeyForDownload(download, [createMod()])).toBeUndefined();
  });

  it("finds the mod whose URL matches the download's source", () => {
    const download = makeDownload("d1", "2026-11-30T19:20:51+02:00", {
      source: nexusSource,
    });
    const mods = [
      createMod({
        key: "other",
        url: "https://www.nexusmods.com/fallout76/mods/999",
      }),
      createMod({
        key: "match",
        url: "https://www.nexusmods.com/fallout76/mods/42?tab=files",
      }),
    ];
    expect(findModKeyForDownload(download, mods)).toBe("match");
  });

  it("prefers the matching mod with the same nexusFileId when several mods match", () => {
    const download = makeDownload("d1", "2026-11-30T19:20:51+02:00", {
      source: nexusSource,
    });
    const mods = [
      createMod({
        key: "old-file",
        url: "https://www.nexusmods.com/fallout76/mods/42",
        nexusFileId: 100,
      }),
      createMod({
        key: "new-file",
        url: "https://www.nexusmods.com/fallout76/mods/42",
        nexusFileId: 123,
      }),
    ];
    expect(findModKeyForDownload(download, mods)).toBe("new-file");
  });

  it("returns undefined when no installed mod matches", () => {
    const download = makeDownload("d1", "2026-11-30T19:20:51+02:00", {
      source: nexusSource,
    });
    const mods = [
      createMod({ url: "https://www.nexusmods.com/fallout76/mods/999" }),
      createMod({ url: "https://example.com/not-nexus" }),
    ];
    expect(findModKeyForDownload(download, mods)).toBeUndefined();
  });
});

describe("resolveModKeyForDownload", () => {
  it("prefers the persisted modKey over the derived one", () => {
    const download = makeDownload("d1", "2026-11-30T19:20:51+02:00", {
      source: nexusSource,
      modKey: "persisted-key",
    });
    const mods = [
      createMod({
        key: "derived-key",
        url: "https://www.nexusmods.com/fallout76/mods/42",
      }),
    ];
    expect(resolveModKeyForDownload(download, mods)).toBe("persisted-key");
  });

  it("falls back to the derived mod key when modKey is not set", () => {
    const download = makeDownload("d1", "2026-11-30T19:20:51+02:00", {
      source: nexusSource,
      modKey: null,
    });
    const mods = [
      createMod({
        key: "derived-key",
        url: "https://www.nexusmods.com/fallout76/mods/42",
      }),
    ];
    expect(resolveModKeyForDownload(download, mods)).toBe("derived-key");
  });
});
