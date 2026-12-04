import {
  ManagedMod,
  ModInstallationState,
  NexusModsModFileInfo,
  NexusModsModInfo,
} from "@/commands/bindings";
import { FlexCol, FlexRow } from "@/components/common";
import {
  determineLatestModVersion,
  isModInstallOutdated,
} from "@/utils/nexusmods";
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
import { memo } from "react";
import { Button, Form, OverlayTrigger, Tooltip } from "react-bootstrap";
import { useTranslation } from "react-i18next";

export const ModTableRow = memo(function ModTableRow(props: {
  mod: ManagedMod;
  state?: ModInstallationState;
  modinfo?: NexusModsModInfo;
  modfile?: NexusModsModFileInfo;
  selected: boolean;
  focused: boolean;
  showNexusModsTitle: boolean;
  onEnable: (modKey: string) => void;
  onDisable: (modKey: string) => void;
  onSelect: (modKey: string) => void;
  onDelete: (modKey: string) => void;
  onUpdate: (modKey: string) => void;
  onFocusRow: (modKey: string) => void;
}) {
  const { t } = useTranslation();

  // TODO: Cleanup
  const modName =
    props.showNexusModsTitle && props.modinfo?.name
      ? props.modinfo.name
      : props.mod.title;
  const latestVersion = determineLatestModVersion({
    modinfo: props.modinfo,
    modfile: props.modfile,
  });
  const isOutdated = isModInstallOutdated({
    mod: props.mod,
    modinfo: props.modinfo,
    modfile: props.modfile,
  });
  let needsDeployment = false;
  let status = t("mods.modOrderTab.table.rows.status.enabled");
  if (props.mod.enabled && props.state) {
    if (props.mod.options.rootFolder !== props.state.rootFolder) {
      needsDeployment = true;
      status = t("mods.modOrderTab.table.rows.status.redeployPending");
    }
  }
  if (props.mod.enabled && !props.state) {
    status = t("mods.modOrderTab.table.rows.status.deployPending");
    needsDeployment = true;
  }
  if (!props.mod.enabled && props.state) {
    status = t("mods.modOrderTab.table.rows.status.removePending");
    needsDeployment = true;
  }
  if (!props.mod.enabled && !props.state)
    status = t("mods.modOrderTab.table.rows.status.disabled");
  const rootFolder = props.mod.options.rootFolder || ".";
  let endorsement, endorsementIcon;
  switch (props.modinfo?.endorseStatus) {
    case "Endorsed":
      endorsement = t("mods.modOrderTab.table.rows.endorsed");
      endorsementIcon = faThumbsUp;
      break;
    case "Abstained":
      endorsement = t("mods.modOrderTab.table.rows.abstained");
      endorsementIcon = faThumbsDown;
      break;
    case "Undecided":
      endorsement = t("mods.modOrderTab.table.rows.undecided");
      endorsementIcon = faQuestionCircle;
      break;
    default:
      endorsement = "-/-";
      endorsementIcon = undefined;
      break;
  }
  const description = [
    t("common.mod", { count: 1 }),
    modName
      ? modName + t("common.aVersion", { version: props.mod.version })
      : undefined,
    status,
    t("mods.modOrderTab.table.header.rootFolder") + " " + rootFolder,
    props.modinfo?.endorseStatus
      ? t("mods.modOrderTab.table.header.endorsement") + ": " + endorsement
      : undefined,
  ]
    .filter((x) => !!x)
    .join(", ");

  return (
    <tr
      key={props.mod.key}
      className={[props.selected ? "selected" : undefined, "allow-drag"]
        .filter((x) => !!x)
        .join(" ")}
      data-mod-key={props.mod.key}
      tabIndex={props.focused ? 0 : -1}
      aria-selected={props.selected}
      aria-label={description}
      draggable={true}
      onFocus={() => props.onFocusRow(props.mod.key)}
    >
      <td className="center" css={css`padding: 0 !important;`}>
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
      </td>
      <td className="center">
        <Form.Check
          checked={props.mod.enabled}
          onChange={(ev) => {
            if (ev.target.checked) {
              props.onEnable(props.mod.key);
            } else {
              props.onDisable(props.mod.key);
            }
          }}
        />
      </td>
      <td
        className="expand"
        onClick={() => props.onSelect(props.mod.key)}
        css={css`
          &:hover {
            text-decoration: underline;
            cursor: pointer;
          }
        `}
      >
        <FlexCol grow>
          <div>
            <b>{modName}</b>
          </div>
          {props.modinfo?.author && (
            <div>
              {t("mods.modOrderTab.table.rows.byAuthor", {
                author: props.modinfo.author,
              })}
            </div>
          )}
        </FlexCol>
      </td>
      <td className="center">
        <div>{props.mod.version}</div>
        {latestVersion && isOutdated && (
          <div
            css={css`
              font-size: 0.8em;
              font-weight: 600;
              color: var(--bs-danger) !important;
            `}
          >
            ({latestVersion})
          </div>
        )}
      </td>
      <td
        className="center"
        css={{
          /*
           * - Needs deployment: Orange, normal
           * - Enabled: Black, normal
           * - Disabled: Gray, italic
           */
          color: needsDeployment
            ? "var(--bs-warning) !important"
            : props.mod.enabled
              ? undefined
              : "gray !important",
          fontStyle:
            !needsDeployment && !props.mod.enabled ? "italic" : undefined,
        }}
      >
        {status}
      </td>
      <td className="center">
        <code>{rootFolder}</code>
      </td>
      <td
        className="center"
        css={{
          /*
           * - Endorsed: green
           * - Abstained: red
           * - Undecided: inherit
           * - Undefined: gray
           */
          color:
            props.modinfo?.endorseStatus === "Endorsed"
              ? "var(--bs-success) !important"
              : props.modinfo?.endorseStatus === "Abstained"
                ? "var(--bs-danger) !important"
                : props.modinfo?.endorseStatus === "Undecided"
                  ? "inherit"
                  : "gray !important",
          fontStyle:
            !needsDeployment && !props.mod.enabled ? "italic" : undefined,
        }}
      >
        {endorsementIcon ? (
          <OverlayTrigger overlay={<Tooltip>{endorsement}</Tooltip>}>
            <FontAwesomeIcon icon={endorsementIcon} aria-label={endorsement} />
          </OverlayTrigger>
        ) : (
          endorsement
        )}
      </td>
      <td className="center">
        <FlexRow gap="8px" css={css`justify-content: flex-end;`}>
          {isOutdated && (
            <Button
              variant="outline-primary"
              size="sm"
              onClick={() => props.onUpdate(props.mod.key)}
            >
              <FontAwesomeIcon icon={faCloudArrowDown} />
              &nbsp;{t("mods.modOrderTab.table.rows.updateButton")}
            </Button>
          )}
          <Button
            variant="outline-danger"
            size="sm"
            onClick={() => props.onDelete(props.mod.key)}
          >
            <FontAwesomeIcon icon={faTrash} />
            &nbsp;{t("mods.modOrderTab.table.rows.deleteButton")}
          </Button>
        </FlexRow>
      </td>
    </tr>
  );
});
