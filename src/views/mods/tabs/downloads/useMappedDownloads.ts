import { commands, Download } from "@/commands/bindings";
import { type AnyError, commandErrorToString } from "@/commands/errors";
import { useDownloads } from "@/hooks/downloads";
import useModinfos from "@/hooks/nexusmods/useModinfos";
import { useStableRows } from "@/hooks/useStableRows";
import { OngoingDownload } from "@/services/downloads";
import { formatBytes } from "@/utils";
import { formatDownloadDate, sortDownloadRows } from "@/utils/downloads";
import { useEffect, useMemo, useState } from "react";

export type FileSizes = ReadonlyMap<string, number>;

export type DownloadRowData =
  | {
      kind: "ongoing";
      download: OngoingDownload;
      fileVersion?: string;
      displayFileName: string;
      formattedProgress?: string;
      downloadedBytes?: number;
      dateTimeStamp: number;
      formattedDateTime: string;
    }
  | {
      kind: "completed";
      download: Download;
      fileVersion?: string;
      displayFileName: string;
      fileSize?: number;
      dateTimeStamp: number;
      formattedDateTime: string;
    };

function useFileSizes(downloads: Download[]) {
  const [fileSizes, setFileSizes] = useState<FileSizes>(new Map());

  useEffect(() => {
    let cancelled = false;

    // Collect all paths for which there are no file sizes yet:
    const paths = [
      ...new Set(
        downloads
          .map((download) => download.filePath)
          .filter((path) => !fileSizes.has(path)),
      ),
    ];
    if (paths.length === 0) return;

    // Request file size for each path and collect everything into the map
    // after every promise resolved:
    void Promise.all(
      paths.map(async (path) => {
        try {
          return [path, Number(await commands.getFileSize(path))] as const;
        } catch (error) {
          console.error(
            `Couldn't get file size of ${path}:`,
            commandErrorToString(error as AnyError),
          );
          return null;
        }
      }),
    ).then((entries) => {
      if (cancelled) return;
      const valid = entries.filter((entry) => entry !== null);
      if (valid.length > 0)
        setFileSizes((prev) => new Map([...prev, ...valid]));
    });

    return () => {
      cancelled = true;
    };
  }, [downloads, fileSizes]);

  return { fileSizes };
}

/**
 * Unique key of a download row. Ongoing and completed downloads can share an
 * id (a completed download reuses its ongoing download's id), so the row kind
 * is part of the key.
 */
export const downloadRowKey = (row: DownloadRowData) =>
  `${row.kind}-${row.download.id}`;

export function useMappedDownloads() {
  const { downloads, ongoing } = useDownloads();
  const { modfiles } = useModinfos();
  const { fileSizes } = useFileSizes(downloads);

  const sortedRows = useMemo(
    () => sortDownloadRows(ongoing, downloads),
    [ongoing, downloads],
  );

  const candidates = useMemo<DownloadRowData[]>(
    () =>
      sortedRows.map((row) => {
        const source = row.download.source?.nexusMods;
        const fileVersion = source ? modfiles.get(source)?.version : undefined;
        if (row.kind === "ongoing") {
          const progress = row.download.progress;
          return {
            ...row,
            fileVersion,
            displayFileName: row.download.fileName ?? row.download.url,
            formattedProgress: progress
              ? `${Math.round(progress.percent * 100)}% (${formatBytes(
                  Number.parseInt(progress.downloadedBytes, 10),
                )} / ${formatBytes(Number.parseInt(progress.totalBytes, 10))})`
              : undefined,
            downloadedBytes: progress
              ? Number.parseInt(progress.downloadedBytes, 10)
              : undefined,
            dateTimeStamp: row.download.startedAt,
            formattedDateTime: new Date(
              row.download.startedAt,
            ).toLocaleString(),
          } satisfies DownloadRowData;
        } else {
          return {
            ...row,
            fileVersion,
            displayFileName: row.download.fileName,
            fileSize: fileSizes.get(row.download.filePath),
            dateTimeStamp: Date.parse(row.download.downloadedDate),
            formattedDateTime: formatDownloadDate(row.download.downloadedDate),
          } satisfies DownloadRowData;
        }
      }),
    [sortedRows, modfiles, fileSizes],
  );

  // Reuse row objects whose download and derived fields are unchanged, so the
  // memoized table rows skip re-rendering on unrelated updates (e.g. every
  // download-progress event would otherwise re-render the whole table):
  const mappedDownloads = useStableRows(candidates, downloadRowKey);

  return { mappedDownloads };
}
