import { FlexRow } from "@/components/common";
import { downloadService } from "@/services/downloads";
import { type DownloadRow } from "@/utils/downloads";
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
import { Button, ButtonProps, OverlayTrigger, Tooltip } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { deleteDownload, installDownload, showInFolder } from "./actions";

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

function StatusIcon(props: { row: DownloadRow }) {
  if (props.row.kind === "ongoing") {
    const download = props.row.download;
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
  return props.row.download.status === "installed" ? (
    <FontAwesomeIcon icon={faCheck} css={css`color: var(--bs-success);`} />
  ) : (
    <FontAwesomeIcon icon={faDownload} />
  );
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

export function StatusCell(props: { row: DownloadRow }) {
  const { t } = useTranslation();
  return (
    <OverlayTrigger
      placement="top"
      overlay={<Tooltip>{getStatusTooltip(props.row, t)}</Tooltip>}
    >
      <span>
        <StatusIcon row={props.row} />
      </span>
    </OverlayTrigger>
  );
}

export function ActionsCell(props: { row: DownloadRow }) {
  const { t } = useTranslation();
  const { row } = props;
  return row.kind === "ongoing" ? (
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
        onClick={() => installDownload(row.download).catch(console.error)}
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
  );
}
