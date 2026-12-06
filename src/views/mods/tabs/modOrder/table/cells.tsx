import { ManagedMod } from "@/commands/bindings";
import { FlexRow } from "@/components/common";
import { deleteMod, updateMod } from "@/services/mods";
import { css } from "@emotion/react";
import {
  faCloudArrowDown,
  faGripVertical,
  faQuestionCircle,
  faThumbsDown,
  faThumbsUp,
  faTrash,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useMemo } from "react";
import { Button, Form, OverlayTrigger, Tooltip } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { ModRowData } from "../useMappedMods";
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
  enabledModCount: number;
  getFilteredRows: () => readonly ManagedMod[];
}) {
  return (
    <Form.Check
      checked={props.enabledModCount > 0}
      onChange={(ev) => {
        if (ev.target.checked) {
          for (const mod of props.getFilteredRows()) {
            enableMod(mod.key);
          }
        } else {
          disableAllMods();
        }
      }}
    />
  );
}

export function EnableModCell(props: { mod: ModRowData }) {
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

export function ModNameCell(props: { mod: ModRowData }) {
  const { t } = useTranslation();
  const { mod } = props;
  return (
    <div
      onClick={() => selectModByKey(mod.key)}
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
        <b>{mod.displayName}</b>
      </div>
      {mod?.author && (
        <div>
          {t("mods.modOrderTab.table.rows.byAuthor", {
            author: mod.author,
          })}
        </div>
      )}
    </div>
  );
}

export function VersionCell(props: { mod: ModRowData }) {
  const { mod } = props;
  return (
    <>
      <div>{mod.version}</div>
      {mod.latestVersion && mod.isOutdated && (
        <div
          css={css`
            font-size: 0.8em;
            font-weight: 600;
            color: var(--bs-danger) !important;
          `}
        >
          ({mod.latestVersion})
        </div>
      )}
    </>
  );
}

export function StatusCell(props: { mod: ModRowData }) {
  const { t } = useTranslation();
  const { mod } = props;
  const status = useMemo(() => {
    switch (mod.deploymentStatus) {
      case "enabled":
        return t("mods.modOrderTab.table.rows.status.enabled");
      case "redeployPending":
        return t("mods.modOrderTab.table.rows.status.redeployPending");
      case "deployPending":
        return t("mods.modOrderTab.table.rows.status.deployPending");
      case "removePending":
        return t("mods.modOrderTab.table.rows.status.removePending");
      case "disabled":
        return t("mods.modOrderTab.table.rows.status.disabled");
    }
  }, [mod.deploymentStatus, t]);
  return (
    <span
      css={{
        /*
         * - Needs deployment: Orange, normal
         * - Enabled: Black, normal
         * - Disabled: Gray, italic
         */
        color: mod.needsDeployment
          ? "var(--bs-warning) !important"
          : mod.enabled
            ? undefined
            : "gray !important",
        fontStyle: !mod.needsDeployment && !mod.enabled ? "italic" : undefined,
      }}
    >
      {status}
    </span>
  );
}

export function RootFolderCell(props: { mod: ModRowData }) {
  return <code>{props.mod.options.rootFolder || "."}</code>;
}

export function EndorsementCell(props: { mod: ModRowData }) {
  const { t } = useTranslation();
  const { mod } = props;
  const { text, icon, color } = useMemo(() => {
    /*
     * - Endorsed: green
     * - Abstained: red
     * - Undecided: inherit
     * - Undefined: gray
     */
    switch (mod.endorseStatus) {
      case "Endorsed":
        return {
          text: t("mods.modOrderTab.table.rows.endorsed"),
          icon: faThumbsUp,
          color: "var(--bs-success) !important",
        };
      case "Abstained":
        return {
          text: t("mods.modOrderTab.table.rows.abstained"),
          icon: faThumbsDown,
          color: "var(--bs-danger) !important",
        };
      case "Undecided":
        return {
          text: t("mods.modOrderTab.table.rows.undecided"),
          icon: faQuestionCircle,
          color: "inherit",
        };
      default:
        return { text: "-/-", icon: undefined, color: "gray !important" };
    }
  }, [mod, t]);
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

export function ActionsCell(props: { mod: ModRowData }) {
  const { t } = useTranslation();
  const { mod } = props;
  return (
    <FlexRow gap="8px" css={css`justify-content: flex-end;`}>
      {mod.isOutdated && (
        <Button
          variant="outline-primary"
          size="sm"
          onClick={() => updateMod(mod.key).catch(console.error)}
        >
          <FontAwesomeIcon icon={faCloudArrowDown} />
          &nbsp;{t("mods.modOrderTab.table.rows.updateButton")}
        </Button>
      )}
      <Button
        variant="outline-danger"
        size="sm"
        onClick={() => deleteMod(mod.key).catch(console.error)}
      >
        <FontAwesomeIcon icon={faTrash} />
        &nbsp;{t("mods.modOrderTab.table.rows.deleteButton")}
      </Button>
    </FlexRow>
  );
}
