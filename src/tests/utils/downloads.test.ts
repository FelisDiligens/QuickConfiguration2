import type { Download } from "@/commands/bindings";
import type { OngoingDownload } from "@/services/downloads";
import { formatDownloadDate, sortDownloadRows } from "@/utils/downloads";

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
