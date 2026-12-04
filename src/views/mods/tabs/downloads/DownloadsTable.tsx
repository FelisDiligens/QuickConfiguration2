import { commands, type Download, type ManagedMod } from "@/commands/bindings";
import Downloads from "@/commands/downloads";
import { type AnyError, commandErrorToString } from "@/commands/errors";
import { FlexRow } from "@/components/common";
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
import { memo, useEffect, useMemo, useState } from "react";
import {
  Button,
  ButtonProps,
  OverlayTrigger,
  Table,
  Tooltip,
} from "react-bootstrap";
import { useTranslation } from "react-i18next";

type FileSizes = ReadonlyMap<string, number>;

function getModFileVersion(
  download: OngoingDownload | Download,
  modfiles: ModFilesMap,
) {
  const source = download.source?.nexusMods;
  if (!source) return undefined;
  return modfiles.get(source)?.version;
}

function installDownload(download: Download) {
  const source = download.source?.nexusMods;
  const modfile = source
    ? useNexusModsStore.getState().getModfile(source)
    : undefined;
  const details: Partial<ManagedMod> = {
    ...(source
      ? {
          url: `https://www.nexusmods.com/${source.gameDomain}/mods/${source.gameScopedId}`,
          nexusFileId: source.fileId,
        }
      : {}),
    ...(modfile?.name ? { title: modfile.name } : {}),
    ...(modfile?.version ? { version: modfile.version } : {}),
  };
  const updateModKey = resolveModKeyForDownload(
    download,
    useModsStore.getState().mods,
  );
  installFromFileWithPath(download.filePath, details, updateModKey)
    .then((installed) => {
      if (installed)
        return Downloads.setDownloadStatus(download.id, "installed");
    })
    .catch(console.error);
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

const DownloadRow = memo(function DownloadRow(
  props: DownloadRow & { fileSizes: FileSizes; modfiles: ModFilesMap },
) {
  const { t } = useTranslation();
  const { fileSizes, modfiles } = props;

  let statusIcon: React.ReactNode;
  let fileName: string;
  let fileVersion: string;
  let fileSize: string;
  let fileTime: string;
  let actions: React.ReactNode = null;

  if (props.kind === "ongoing") {
    const download = props.download;
    fileName = download.fileName ?? download.url;
    fileVersion = getModFileVersion(download, modfiles) ?? "—";
    if (download.error) {
      statusIcon = (
        <FontAwesomeIcon
          icon={faCircleExclamation}
          css={css`color: var(--bs-danger);`}
        />
      );
    } else if (download.waitingForIntervention) {
      statusIcon = (
        <FontAwesomeIcon
          icon={faHourglassHalf}
          css={css`color: var(--bs-warning);`}
        />
      );
    } else {
      statusIcon = <FontAwesomeIcon icon={faSpinner} spin />;
    }
    fileSize = download.progress
      ? `${Math.round(download.progress.percent * 100)}% (${formatBytes(
          Number.parseInt(download.progress.downloadedBytes, 10),
        )} / ${formatBytes(Number.parseInt(download.progress.totalBytes, 10))})`
      : "—";
    fileTime = new Date(download.startedAt).toLocaleString();
    actions = (
      <FlexRow gap="8px" css={css`justify-content: flex-end;`}>
        <RowButton
          variant="outline-danger"
          tooltip={t("mods.downloadsTab.table.actionCancel")}
          icon={faXmark}
          onClick={() => downloadService.cancelDownload(download.id)}
        />
      </FlexRow>
    );
  } else {
    const download = props.download;
    fileName = download.fileName;
    fileVersion = getModFileVersion(download, modfiles) ?? "—";
    statusIcon =
      download.status === "installed" ? (
        <FontAwesomeIcon icon={faCheck} css={css`color: var(--bs-success);`} />
      ) : (
        <FontAwesomeIcon icon={faDownload} />
      );
    const size = fileSizes.get(download.filePath);
    fileSize = size != null ? formatBytes(size) : "—";
    fileTime = formatDownloadDate(download.downloadedDate);
    actions = (
      <FlexRow gap="8px" css={css`justify-content: flex-end;`}>
        <RowButton
          variant="outline-primary"
          tooltip={t("mods.downloadsTab.table.actionInstall")}
          icon={faDownload}
          onClick={() => installDownload(download)}
        />
        <RowButton
          variant="outline-secondary"
          tooltip={t("mods.downloadsTab.table.actionShowInFolder")}
          icon={faFolderOpen}
          onClick={() => void showInFolder(download.filePath)}
        />
        <RowButton
          variant="outline-danger"
          tooltip={t("mods.downloadsTab.table.actionDelete")}
          icon={faTrash}
          onClick={() => void deleteDownload(download, t)}
        />
      </FlexRow>
    );
  }

  const statusTooltip =
    props.kind === "ongoing"
      ? props.download.error
        ? t("mods.downloadsTab.table.statusFailed")
        : props.download.waitingForIntervention
          ? t("mods.downloadsTab.table.statusWaiting")
          : t("mods.downloadsTab.table.statusDownloading")
      : props.download.status === "installed"
        ? t("mods.downloadsTab.table.statusInstalled")
        : t("mods.downloadsTab.table.statusDownloaded");

  return (
    <tr>
      <td className="center">
        <OverlayTrigger
          placement="top"
          overlay={<Tooltip>{statusTooltip}</Tooltip>}
        >
          <span>{statusIcon}</span>
        </OverlayTrigger>
      </td>
      <td className="expand">{fileName}</td>
      <td className="center">{fileVersion}</td>
      <td className="center">{fileSize}</td>
      <td className="center">{fileTime}</td>
      <td className="center">{actions}</td>
    </tr>
  );
});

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
      <Table
        hover
        size="sm"
        css={css`
          white-space: nowrap;
          & td, & th {
            padding: 5px 10px;
            vertical-align: middle;
          }
          & td.center, & th.center {
            text-align: center;
          }
          & td.expand, & th.expand {
            width: 100%;
          }
          & tr:hover td {
            background-color: var(--bs-table-hover-bg);
          }
        `}
      >
        <thead
          css={css`
            th {
              font-weight: 600;
              font-size: 0.8em;
              opacity: 0.6;
            }
          `}
        >
          <tr>
            <th></th>
            <th className="expand">
              {t("mods.downloadsTab.table.header.fileName")}
            </th>
            <th className="center">
              {t("mods.downloadsTab.table.header.fileVersion")}
            </th>
            <th className="center">
              {t("mods.downloadsTab.table.header.fileSize")}
            </th>
            <th className="center">
              {t("mods.downloadsTab.table.header.fileTime")}
            </th>
            <th>{t("mods.downloadsTab.table.header.actions")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <DownloadRow
              key={row.download.id}
              {...row}
              fileSizes={fileSizes}
              modfiles={modfiles}
            />
          ))}
        </tbody>
      </Table>
    </div>
  );
}
