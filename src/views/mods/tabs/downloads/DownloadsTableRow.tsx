import { commands, type Download, type ManagedMod } from "@/commands/bindings";
import Downloads from "@/commands/downloads";
import { type AnyError } from "@/commands/errors";
import { FlexRow } from "@/components/common";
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
import { memo } from "react";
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

async function installDownload(download: Download) {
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

export const DownloadsTableRow = memo(function DownloadRow(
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
