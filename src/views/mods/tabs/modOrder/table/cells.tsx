import { ManagedMod } from "@/commands/bindings";
import { FlexRow } from "@/components/common";
import { deleteMod, updateMod } from "@/services/mods";
import { css } from "@emotion/react";
import {
  faCloudArrowDown,
  faGripVertical,
  faTrash,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Button, Form, OverlayTrigger, Tooltip } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { ModRowData, useEnabledModCount } from "../useMappedMods";
import {
  getDeploymentStatusTranslation,
  getEndorsementDisplay,
} from "./status";
import {
  disableAllMods,
  disableMod,
  enableMod,
  selectModByKey,
} from "./actions";

export function DragHandleCell() {
  return (
    <FontAwesomeIcon
      icon={faGripVertical}
      className="drag-handle"
      css={css`
        padding: 5px 10px 2px;
        &:hover {
          cursor: grab;
        }
      `}
    />
  );
}

export function EnableAllHeaderCell(props: {
  getFilteredRows: () => readonly ModRowData[];
}) {
  // Subscribed here rather than passed in from `ModTable`, so the count is not
  // part of the `columns` memo (see `useEnabledModCount`):
  const enabledModCount = useEnabledModCount();
  return (
    <Form.Check
      checked={enabledModCount > 0}
      onChange={(ev) => {
        if (ev.target.checked) {
          for (const row of props.getFilteredRows()) {
            enableMod(row.mod.key);
          }
        } else {
          disableAllMods();
        }
      }}
    />
  );
}

export function EnableModCell(props: { mod: ManagedMod }) {
  return (
    <Form.Check
      checked={props.mod.enabled}
      onChange={(ev) => {
        if (ev.target.checked) {
          enableMod(props.mod.key);
        } else {
          disableMod(props.mod.key);
        }
      }}
    />
  );
}

export function ModNameCell(props: { row: ModRowData }) {
  const { t } = useTranslation();
  return (
    <div
      onClick={() => selectModByKey(props.row.mod.key)}
      css={css`
        display: flex;
        flex-direction: column;
        flex-grow: 1;
        &:hover {
          text-decoration: underline;
          cursor: pointer;
        }
      `}
    >
      <div>
        <b>{props.row.displayName}</b>
      </div>
      {props.row?.author && (
        <div>
          {t("mods.modOrderTab.table.rows.byAuthor", {
            author: props.row.author,
          })}
        </div>
      )}
    </div>
  );
}

export function VersionCell(props: { row: ModRowData }) {
  const { row } = props;
  return (
    <>
      <div>{row.mod.version}</div>
      {row.latestVersion && row.isOutdated && (
        <div
          css={css`
            font-size: 0.8em;
            font-weight: 600;
            color: var(--bs-danger) !important;
          `}
        >
          ({row.latestVersion})
        </div>
      )}
    </>
  );
}

export function StatusCell(props: { row: ModRowData }) {
  const { t } = useTranslation();
  const { row } = props;
  const status = getDeploymentStatusTranslation(row.deploymentStatus, t);
  return (
    <span
      css={{
        /*
         * - Needs deployment: Orange, normal
         * - Enabled: Black, normal
         * - Disabled: Gray, italic
         */
        color: row.needsDeployment
          ? "var(--bs-warning) !important"
          : row.mod.enabled
            ? undefined
            : "gray !important",
        fontStyle:
          !row.needsDeployment && !row.mod.enabled ? "italic" : undefined,
      }}
    >
      {status}
    </span>
  );
}

export function RootFolderCell(props: { mod: ManagedMod }) {
  return <code>{props.mod.options.rootFolder || "."}</code>;
}

export function EndorsementCell(props: { row: ModRowData }) {
  const { t } = useTranslation();
  const { row } = props;
  const { text, icon, color } = getEndorsementDisplay(row.endorseStatus, t);
  return (
    <span css={{ color }}>
      {icon ? (
        <OverlayTrigger overlay={<Tooltip>{text}</Tooltip>}>
          <FontAwesomeIcon icon={icon} aria-label={text} />
        </OverlayTrigger>
      ) : (
        text
      )}
    </span>
  );
}

export function ActionsCell(props: { row: ModRowData }) {
  const { t } = useTranslation();
  const { row } = props;
  return (
    <FlexRow gap="8px" css={css`justify-content: flex-end;`}>
      {row.isOutdated && (
        <Button
          variant="outline-primary"
          size="sm"
          onClick={() => updateMod(row.mod.key).catch(console.error)}
        >
          <FontAwesomeIcon icon={faCloudArrowDown} />
          &nbsp;{t("mods.modOrderTab.table.rows.updateButton")}
        </Button>
      )}
      <Button
        variant="outline-danger"
        size="sm"
        onClick={() => deleteMod(row.mod.key).catch(console.error)}
      >
        <FontAwesomeIcon icon={faTrash} />
        &nbsp;{t("mods.modOrderTab.table.rows.deleteButton")}
      </Button>
    </FlexRow>
  );
}
