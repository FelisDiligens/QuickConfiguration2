import { commands, type Download, type ManagedMod } from "@/commands/bindings";
import Downloads from "@/commands/downloads";
import { type AnyError, commandErrorToString } from "@/commands/errors";
import {
  DataTable,
  DataTableSearchBar,
  FlexRow,
  type TableColumn,
} from "@/components/common";
import { useDownloads } from "@/hooks/downloads";
import useModinfos from "@/hooks/nexusmods/useModinfos";
import { confirmModal, errorModal } from "@/hooks/useModal";
import { downloadService, type OngoingDownload } from "@/services/downloads";
import { installFromFileWithPath } from "@/services/mods";
import { useModsStore } from "@/stores/mods";
import { useNexusModsStore } from "@/stores/nexusmods";
import { formatBytes } from "@/utils";
import {
  type DownloadRow,
  formatDownloadDate,
  resolveModKeyForDownload,
  sortDownloadRows,
} from "@/utils/downloads";
import type { ModFilesMap } from "@/utils/nexusmods";
import { css } from "@emotion/react";
import { IconProp } from "@fortawesome/fontawesome-svg-core";
import {
  faCheck,
  faCircleExclamation,
  faDownload,
  faFolderOpen,
  faHourglassHalf,
  faSpinner,
  faTrash,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { dirname } from "@tauri-apps/api/path";
import { t } from "i18next";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, ButtonProps, OverlayTrigger, Tooltip } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { FileSizes } from "./types";

function getModFileVersion(
  download: OngoingDownload | Download,
  modfiles: ModFilesMap,
) {
  const source = download.source?.nexusMods;
  if (!source) return undefined;
  return modfiles.get(source)?.version;
}

function getFileName(row: DownloadRow) {
  return row.kind === "ongoing"
    ? (row.download.fileName ?? row.download.url)
    : row.download.fileName;
}

function getFileVersion(row: DownloadRow, modfiles: ModFilesMap) {
  return getModFileVersion(row.download, modfiles) ?? "—";
}

function getFileSize(row: DownloadRow, fileSizes: FileSizes) {
  if (row.kind === "ongoing") {
    const { progress } = row.download;
    return progress
      ? `${Math.round(progress.percent * 100)}% (${formatBytes(
          Number.parseInt(progress.downloadedBytes, 10),
        )} / ${formatBytes(Number.parseInt(progress.totalBytes, 10))})`
      : "—";
  }
  const size = fileSizes.get(row.download.filePath);
  return size != null ? formatBytes(size) : "—";
}

function getFileTime(row: DownloadRow) {
  return row.kind === "ongoing"
    ? new Date(row.download.startedAt).toLocaleString()
    : formatDownloadDate(row.download.downloadedDate);
}

function getFileSizeBytes(row: DownloadRow, fileSizes: FileSizes): number {
  if (row.kind === "ongoing") {
    const { progress } = row.download;
    return progress ? Number.parseInt(progress.downloadedBytes, 10) : -1;
  }
  return fileSizes.get(row.download.filePath) ?? -1;
}

function getFileTimeStamp(row: DownloadRow): number {
  return row.kind === "ongoing"
    ? row.download.startedAt
    : Date.parse(row.download.downloadedDate);
}

function getStatusTooltip(
  row: DownloadRow,
  t: ReturnType<typeof useTranslation>["t"],
) {
  if (row.kind === "ongoing") {
    return row.download.error
      ? t("mods.downloadsTab.table.statusFailed")
      : row.download.waitingForIntervention
        ? t("mods.downloadsTab.table.statusWaiting")
        : t("mods.downloadsTab.table.statusDownloading");
  }
  return row.download.status === "installed"
    ? t("mods.downloadsTab.table.statusInstalled")
    : t("mods.downloadsTab.table.statusDownloaded");
}

function getStatusIcon(row: DownloadRow) {
  if (row.kind === "ongoing") {
    const download = row.download;
    if (download.error) {
      return (
        <FontAwesomeIcon
          icon={faCircleExclamation}
          css={css`color: var(--bs-danger);`}
        />
      );
    } else if (download.waitingForIntervention) {
      return (
        <FontAwesomeIcon
          icon={faHourglassHalf}
          css={css`color: var(--bs-warning);`}
        />
      );
    }
    return <FontAwesomeIcon icon={faSpinner} spin />;
  }
  return row.download.status === "installed" ? (
    <FontAwesomeIcon icon={faCheck} css={css`color: var(--bs-success);`} />
  ) : (
    <FontAwesomeIcon icon={faDownload} />
  );
}

export async function installDownload(download: Download) {
  if (!(await commands.isFile(download.filePath))) {
    if (
      await confirmModal({
        title: t("mods.downloadsTab.modals.deleteOutdatedTitle"),
        children: t("mods.downloadsTab.modals.deleteOutdatedText"),
      })
    ) {
      await Downloads.deleteDownload(download.id, false);
    }
    return;
  }
  const source = download.source?.nexusMods;
  const modfile = source
    ? useNexusModsStore.getState().getModfile(source)
    : undefined;
  const details: Partial<ManagedMod> = {
    url: source
      ? `https://www.nexusmods.com/${source.gameDomain}/mods/${source.gameScopedId}`
      : undefined,
    nexusFileId: source?.fileId,
    title: modfile?.name,
    version: modfile?.version,
  };
  const updateModKey = resolveModKeyForDownload(
    download,
    useModsStore.getState().mods,
  );
  try {
    const installed = await installFromFileWithPath(
      download.filePath,
      details,
      updateModKey,
    );
    if (installed) return Downloads.setDownloadStatus(download.id, "installed");
  } catch (e) {
    console.error(e);
  }
}

async function deleteDownload(
  download: Download,
  t: ReturnType<typeof useTranslation>["t"],
) {
  const ok = await confirmModal({
    title: t("mods.downloadsTab.table.deleteConfirmTitle"),
    children: t("mods.downloadsTab.table.deleteConfirmText", {
      fileName: download.fileName,
    }),
  });
  if (!ok) return;
  try {
    await Downloads.deleteDownload(download.id, true);
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  }
}

async function showInFolder(filePath: string) {
  try {
    await commands.openPathInFileExplorer(await dirname(filePath));
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  }
}

function RowButton(props: {
  variant: ButtonProps["variant"];
  tooltip: string;
  icon: IconProp;
  onClick: () => void;
}) {
  return (
    <OverlayTrigger
      placement="top"
      overlay={<Tooltip>{props.tooltip}</Tooltip>}
    >
      <Button variant={props.variant} size="sm" onClick={props.onClick}>
        <FontAwesomeIcon icon={props.icon} />
      </Button>
    </OverlayTrigger>
  );
}

export default function DownloadsTable() {
  const { t } = useTranslation();
  const { downloads, ongoing } = useDownloads();
  const { modfiles } = useModinfos();
  const [fileSizes, setFileSizes] = useState<FileSizes>(new Map());

  useEffect(() => {
    let cancelled = false;
    const paths = [
      ...new Set(
        downloads
          .map((download) => download.filePath)
          .filter((path) => !fileSizes.has(path)),
      ),
    ];
    if (paths.length === 0) return;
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

  const rows = useMemo(
    () => sortDownloadRows(ongoing, downloads),
    [ongoing, downloads],
  );

  const [filter, setFilter] = useState("");

  const columns = useMemo<TableColumn<DownloadRow, unknown>[]>(
    () => [
      {
        name: "status",
        header: "",
        selector: (row) => row.kind,
        align: "center",
        grow: 0,
        cell: ({ row }) => (
          <OverlayTrigger
            placement="top"
            overlay={<Tooltip>{getStatusTooltip(row, t)}</Tooltip>}
          >
            <span>{getStatusIcon(row)}</span>
          </OverlayTrigger>
        ),
      },
      {
        name: "fileName",
        header: t("mods.downloadsTab.table.header.fileName"),
        selector: (row) => getFileName(row),
        filterable: true,
        sortable: true,
        grow: 1,
      },
      {
        name: "fileVersion",
        header: t("mods.downloadsTab.table.header.fileVersion"),
        selector: (row) => getFileVersion(row, modfiles),
        sortable: true,
        align: "center",
      },
      {
        name: "fileSize",
        header: t("mods.downloadsTab.table.header.fileSize"),
        selector: (row) => getFileSize(row, fileSizes),
        sortValue: (row) => getFileSizeBytes(row, fileSizes),
        sortable: true,
        align: "center",
      },
      {
        name: "fileTime",
        header: t("mods.downloadsTab.table.header.fileTime"),
        selector: (row) => getFileTime(row),
        sortValue: getFileTimeStamp,
        sortable: true,
        align: "center",
      },
      {
        name: "actions",
        header: t("mods.downloadsTab.table.header.actions"),
        selector: () => "",
        align: "center",
        cell: ({ row }) =>
          row.kind === "ongoing" ? (
            <FlexRow gap="8px" css={css`justify-content: flex-end;`}>
              <RowButton
                variant="outline-danger"
                tooltip={t("mods.downloadsTab.table.actionCancel")}
                icon={faXmark}
                onClick={() => downloadService.cancelDownload(row.download.id)}
              />
            </FlexRow>
          ) : (
            <FlexRow gap="8px" css={css`justify-content: flex-end;`}>
              <RowButton
                variant="outline-primary"
                tooltip={t("mods.downloadsTab.table.actionInstall")}
                icon={faDownload}
                onClick={() =>
                  installDownload(row.download).catch(console.error)
                }
              />
              <RowButton
                variant="outline-secondary"
                tooltip={t("mods.downloadsTab.table.actionShowInFolder")}
                icon={faFolderOpen}
                onClick={() => void showInFolder(row.download.filePath)}
              />
              <RowButton
                variant="outline-danger"
                tooltip={t("mods.downloadsTab.table.actionDelete")}
                icon={faTrash}
                onClick={() => void deleteDownload(row.download, t)}
              />
            </FlexRow>
          ),
      },
    ],
    [t, modfiles, fileSizes],
  );

  const handleRowDelete = useCallback(
    (row: DownloadRow) => {
      if (row.kind === "completed") void deleteDownload(row.download, t);
    },
    [t],
  );

  return (
    <div
      css={css`
        display: flex;
        flex-direction: column;
        flex-grow: 1;
        flex-shrink: 1;
        overflow-x: auto;
        padding: 0;
      `}
    >
      <DataTableSearchBar
        value={filter}
        onChange={setFilter}
        placeholder={t("mods.downloadsTab.searchForDownload")}
      />
      <DataTable
        columns={columns}
        data={rows}
        filter={filter}
        onFilterChange={setFilter}
        dataKey={(row) => row.download.id}
        keyboardNavigation
        onRowDelete={handleRowDelete}
        getRowLabel={getFileName}
      />
    </div>
  );
}
