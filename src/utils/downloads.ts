import type { Download, ManagedMod } from "@/commands/bindings";
import type { OngoingDownload } from "@/services/downloads";
import { parseNexusModsUrl } from "@/utils/nexusmods";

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

/**
 * Finds the key of the installed mod a download belongs to, by matching the download's
 * NexusMods source against the mods' URLs. If several mods match, prefers the one whose
 * `nexusFileId` equals the download's file ID. Returns `undefined` when nothing matches.
 */
export function findModKeyForDownload(
  download: Download,
  mods: ManagedMod[],
): string | undefined {
  const source = download.source?.nexusMods;
  if (!source) return undefined;
  const matches = mods.filter((mod) => {
    const parsed = parseNexusModsUrl(mod.url);
    return (
      parsed != null &&
      parsed.gameDomain === source.gameDomain &&
      parsed.gameScopedId === source.gameScopedId
    );
  });
  if (matches.length === 0) return undefined;
  return (
    matches.find((mod) => mod.nexusFileId === source.fileId) ?? matches[0]
  ).key;
}

/**
 * Resolves the key of the mod a download should be installed as an update of:
 * the persisted `modKey` if present, otherwise derived from the download's source.
 */
export function resolveModKeyForDownload(
  download: Download,
  mods: ManagedMod[],
): string | undefined {
  return download.modKey ?? findModKeyForDownload(download, mods);
}
