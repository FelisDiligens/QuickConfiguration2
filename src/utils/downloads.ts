import type { Download } from "@/commands/bindings";
import type { OngoingDownload } from "@/services/downloads";

export type DownloadRow =
  | { kind: "ongoing"; download: OngoingDownload }
  | { kind: "completed"; download: Download };

/**
 * Sorts download rows for the downloads tab: ongoing downloads first (most recently
 * started first), then completed downloads by downloaded date, newest first.
 */
export function sortDownloadRows(
  ongoing: OngoingDownload[],
  downloads: Download[],
): DownloadRow[] {
  const ongoingRows: DownloadRow[] = [...ongoing]
    .sort((a, b) => b.startedAt - a.startedAt)
    .map((download) => ({ kind: "ongoing", download }));
  const completedRows: DownloadRow[] = [...downloads]
    .sort((a, b) => Date.parse(b.downloadedDate) - Date.parse(a.downloadedDate))
    .map((download) => ({ kind: "completed", download }));
  return [...ongoingRows, ...completedRows];
}

/** Formats a download's RFC3339 date string for display in the downloads tab. */
export function formatDownloadDate(date: string): string {
  return new Date(date).toLocaleString();
}
