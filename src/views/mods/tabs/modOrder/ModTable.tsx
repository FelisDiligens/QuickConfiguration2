import {
  ManagedMod,
  ModInstallationState,
  NexusModsModInfo,
} from "@/commands/bindings";
import {
  DataTable,
  DataTableSearchBar,
  FlexCol,
  FlexRow,
  type TableColumn,
} from "@/components/common";
import useModinfos from "@/hooks/nexusmods/useModinfos";
import { deleteMod, updateMod } from "@/services/mods";
import { useModsStore } from "@/stores/mods";
import { useSettingsStore } from "@/stores/settings";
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
import { useCallback, useMemo, useState } from "react";
import { Button, Form, OverlayTrigger, Tooltip } from "react-bootstrap";
import { useTranslation } from "react-i18next";

function getModDisplayName(
  mod: ManagedMod,
  modinfo: NexusModsModInfo | undefined,
  showNexusModsTitle: boolean,
) {
  return showNexusModsTitle && modinfo?.name ? modinfo.name : mod.title;
}

function getModStatus(
  mod: ManagedMod,
  state: ModInstallationState | undefined,
  t: ReturnType<typeof useTranslation>["t"],
) {
  let needsDeployment = false;
  let status = t("mods.modOrderTab.table.rows.status.enabled");
  if (mod.enabled && state) {
    if (mod.options.rootFolder !== state.rootFolder) {
      needsDeployment = true;
      status = t("mods.modOrderTab.table.rows.status.redeployPending");
    }
  }
  if (mod.enabled && !state) {
    status = t("mods.modOrderTab.table.rows.status.deployPending");
    needsDeployment = true;
  }
  if (!mod.enabled && state) {
    status = t("mods.modOrderTab.table.rows.status.removePending");
    needsDeployment = true;
  }
  if (!mod.enabled && !state)
    status = t("mods.modOrderTab.table.rows.status.disabled");
  return { status, needsDeployment };
}

function getEndorsement(
  modinfo: NexusModsModInfo | undefined,
  t: ReturnType<typeof useTranslation>["t"],
) {
  switch (modinfo?.endorseStatus) {
    case "Endorsed":
      return {
        text: t("mods.modOrderTab.table.rows.endorsed"),
        icon: faThumbsUp,
      };
    case "Abstained":
      return {
        text: t("mods.modOrderTab.table.rows.abstained"),
        icon: faThumbsDown,
      };
    case "Undecided":
      return {
        text: t("mods.modOrderTab.table.rows.undecided"),
        icon: faQuestionCircle,
      };
    default:
      return { text: "-/-", icon: undefined };
  }
}

/** Sort rank for the endorsement column: Endorsed first, unendorsed last. */
function getEndorsementRank(modinfo: NexusModsModInfo | undefined): number {
  switch (modinfo?.endorseStatus) {
    case "Endorsed":
      return 0;
    case "Abstained":
      return 1;
    case "Undecided":
      return 2;
    default:
      return 3;
  }
}

function DragHandleCell() {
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

function EnableAllHeaderCell(props: {
  enabledModCount: number;
  filteredMods: ManagedMod[];
  onEnableMod: (key: string) => void;
  onDisableAllMods: () => void;
}) {
  return (
    <Form.Check
      checked={props.enabledModCount > 0}
      onChange={(ev) => {
        if (ev.target.checked) {
          for (const mod of props.filteredMods) {
            props.onEnableMod(mod.key);
          }
        } else {
          props.onDisableAllMods();
        }
      }}
    />
  );
}

function EnableModCell(props: {
  mod: ManagedMod;
  onEnableMod: (key: string) => void;
  onDisableMod: (key: string) => void;
}) {
  return (
    <Form.Check
      checked={props.mod.enabled}
      onChange={(ev) => {
        if (ev.target.checked) {
          props.onEnableMod(props.mod.key);
        } else {
          props.onDisableMod(props.mod.key);
        }
      }}
    />
  );
}

function ModNameCell(props: { mod: ManagedMod }) {
  const { t } = useTranslation();
  const { modinfos } = useModinfos();
  const showNexusModsTitle = useSettingsStore(
    (store) => store.modManager.showNexusModsTitle,
  );
  const selectModByKey = useModsStore((store) => store.selectModByKey);
  const { mod } = props;
  const modinfo = modinfos.get(mod);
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
        <b>{getModDisplayName(mod, modinfo, showNexusModsTitle)}</b>
      </div>
      {modinfo?.author && (
        <div>
          {t("mods.modOrderTab.table.rows.byAuthor", {
            author: modinfo.author,
          })}
        </div>
      )}
    </div>
  );
}

function VersionCell(props: { mod: ManagedMod }) {
  const { modinfos, modfiles } = useModinfos();
  const { mod } = props;
  const modinfo = modinfos.get(mod);
  const modfile = modfiles.get(mod);
  const latestVersion = determineLatestModVersion({ modinfo, modfile });
  const isOutdated = isModInstallOutdated({ mod, modinfo, modfile });
  return (
    <>
      <div>{mod.version}</div>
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
    </>
  );
}

function StatusCell(props: { mod: ManagedMod }) {
  const { t } = useTranslation();
  const { mod } = props;
  const state = useModsStore((store) =>
    store.state.find((entry) => entry.key === mod.key),
  );
  const { status, needsDeployment } = getModStatus(mod, state, t);
  return (
    <span
      css={{
        /*
         * - Needs deployment: Orange, normal
         * - Enabled: Black, normal
         * - Disabled: Gray, italic
         */
        color: needsDeployment
          ? "var(--bs-warning) !important"
          : mod.enabled
            ? undefined
            : "gray !important",
        fontStyle: !needsDeployment && !mod.enabled ? "italic" : undefined,
      }}
    >
      {status}
    </span>
  );
}

function RootFolderCell(props: { mod: ManagedMod }) {
  return <code>{props.mod.options.rootFolder || "."}</code>;
}

function EndorsementCell(props: { mod: ManagedMod }) {
  const { t } = useTranslation();
  const { modinfos } = useModinfos();
  const { mod } = props;
  const state = useModsStore((store) =>
    store.state.find((entry) => entry.key === mod.key),
  );
  const { needsDeployment } = getModStatus(mod, state, t);
  const { text, icon } = getEndorsement(modinfos.get(mod), t);
  return (
    <span
      css={{
        /*
         * - Endorsed: green
         * - Abstained: red
         * - Undecided: inherit
         * - Undefined: gray
         */
        color:
          modinfos.get(mod)?.endorseStatus === "Endorsed"
            ? "var(--bs-success) !important"
            : modinfos.get(mod)?.endorseStatus === "Abstained"
              ? "var(--bs-danger) !important"
              : modinfos.get(mod)?.endorseStatus === "Undecided"
                ? "inherit"
                : "gray !important",
        fontStyle: !needsDeployment && !mod.enabled ? "italic" : undefined,
      }}
    >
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

function ActionsCell(props: { mod: ManagedMod }) {
  const { t } = useTranslation();
  const { modinfos, modfiles } = useModinfos();
  const { mod } = props;
  const modinfo = modinfos.get(mod);
  const modfile = modfiles.get(mod);
  const isOutdated = isModInstallOutdated({ mod, modinfo, modfile });
  return (
    <FlexRow gap="8px" css={css`justify-content: flex-end;`}>
      {isOutdated && (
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

export default function ModTable() {
  const { t } = useTranslation();

  const mods = useModsStore((store) => store.mods);
  const modStates = useModsStore((store) => store.state);
  const setMods = useModsStore((store) => store.setMods);
  const enableMod = useModsStore((store) => store.enableMod);
  const disableMod = useModsStore((store) => store.disableMod);
  const disableAllMods = useModsStore((store) => store.disableAllMods);
  const selectedModKey = useModsStore((store) => store.selectedModKey);
  const selectModByKey = useModsStore((store) => store.selectModByKey);

  const showNexusModsTitle = useSettingsStore(
    (store) => store.modManager.showNexusModsTitle,
  );

  const enabledModCount = useMemo(
    () => mods?.filter((mod) => mod.enabled)?.length || 0,
    [mods],
  );

  const { modinfos, modfiles } = useModinfos();
  const modStateByKey = useMemo(
    () => new Map(modStates.map((state) => [state.key, state])),
    [modStates],
  );

  const [filter, setFilter] = useState("");
  const filteredMods = useMemo(
    () =>
      mods.filter((mod) =>
        getModDisplayName(mod, modinfos.get(mod), showNexusModsTitle)
          .toLocaleLowerCase()
          .includes(filter.toLocaleLowerCase()),
      ),
    [mods, filter, modinfos, showNexusModsTitle],
  );

  const handleDeleteMod = useCallback((modKey: string) => {
    deleteMod(modKey).catch(console.error);
  }, []);

  const columns = useMemo<TableColumn<ManagedMod, unknown>[]>(
    () => [
      {
        name: "dragHandle",
        header: "",
        selector: () => "",
        align: "center",
        grow: 0,
        css: css`
          padding: 0 !important;
        `,
        cell: DragHandleCell,
      },
      {
        name: "enabled",
        selector: (mod) => mod.enabled,
        align: "center",
        grow: 0,
        header: (
          <EnableAllHeaderCell
            enabledModCount={enabledModCount}
            filteredMods={filteredMods}
            onEnableMod={enableMod}
            onDisableAllMods={disableAllMods}
          />
        ),
        cell: ({ row: mod }) => (
          <EnableModCell
            mod={mod}
            onEnableMod={enableMod}
            onDisableMod={disableMod}
          />
        ),
      },
      {
        name: "modName",
        header: t("mods.modOrderTab.table.header.modName"),
        selector: (mod) =>
          getModDisplayName(mod, modinfos.get(mod), showNexusModsTitle),
        filterable: true,
        sortable: true,
        grow: 1,
        cell: ({ row: mod }) => <ModNameCell mod={mod} />,
      },
      {
        name: "version",
        header: t("mods.modOrderTab.table.header.version"),
        selector: (mod) => mod.version,
        sortable: true,
        align: "center",
        cell: ({ row: mod }) => <VersionCell mod={mod} />,
      },
      {
        name: "status",
        header: t("mods.modOrderTab.table.header.status"),
        selector: (mod) =>
          getModStatus(mod, modStateByKey.get(mod.key), t).status,
        sortable: true,
        align: "center",
        cell: ({ row: mod }) => <StatusCell mod={mod} />,
      },
      {
        name: "rootFolder",
        header: t("mods.modOrderTab.table.header.rootFolder"),
        selector: (mod) => mod.options.rootFolder || ".",
        sortable: true,
        align: "center",
        cell: ({ row: mod }) => <RootFolderCell mod={mod} />,
      },
      {
        name: "endorsement",
        header: t("mods.modOrderTab.table.header.endorsement"),
        selector: (mod) => getEndorsement(modinfos.get(mod), t).text,
        sortValue: (mod) => getEndorsementRank(modinfos.get(mod)),
        sortable: true,
        align: "center",
        cell: ({ row: mod }) => <EndorsementCell mod={mod} />,
      },
      {
        name: "actions",
        header: t("mods.modOrderTab.table.header.actions"),
        selector: () => "",
        align: "center",
        cell: ({ row: mod }) => <ActionsCell mod={mod} />,
      },
    ],
    [
      enabledModCount,
      filteredMods,
      enableMod,
      disableMod,
      disableAllMods,
      selectModByKey,
      modinfos,
      modfiles,
      modStateByKey,
      showNexusModsTitle,
      handleDeleteMod,
      t,
    ],
  );

  const getRowLabel = useCallback(
    (mod: ManagedMod) =>
      getModDisplayName(mod, modinfos.get(mod), showNexusModsTitle),
    [modinfos, showNexusModsTitle],
  );

  const getRowProps = useCallback(
    (mod: ManagedMod) => {
      const modinfo = modinfos.get(mod);
      const state = modStateByKey.get(mod.key);
      const modName = getModDisplayName(mod, modinfo, showNexusModsTitle);
      const { status } = getModStatus(mod, state, t);
      const rootFolder = mod.options.rootFolder || ".";
      const { text: endorsement } = getEndorsement(modinfo, t);
      const description = [
        t("common.mod", { count: 1 }),
        modName
          ? modName + t("common.aVersion", { version: mod.version })
          : undefined,
        status,
        t("mods.modOrderTab.table.header.rootFolder") + " " + rootFolder,
        modinfo?.endorseStatus
          ? t("mods.modOrderTab.table.header.endorsement") + ": " + endorsement
          : undefined,
      ]
        .filter((x) => !!x)
        .join(", ");
      const selected = selectedModKey === mod.key;
      return {
        className: [selected ? "selected" : undefined, "allow-drag"]
          .filter((x) => !!x)
          .join(" "),
        draggable: true,
        "aria-selected": selected,
        "aria-label": description,
      };
    },
    [modinfos, modStateByKey, showNexusModsTitle, selectedModKey, t],
  );

  return (
    <FlexCol grow css={css`overflow-x: auto;`}>
      <DataTableSearchBar
        value={filter}
        onChange={setFilter}
        placeholder={t("mods.modOrderTab.searchForMod")}
      />
      <DataTable
        columns={columns}
        data={mods}
        filter={filter}
        onFilterChange={setFilter}
        dataKey="key"
        rowReordering={{
          values: mods,
          setValues: setMods,
          dragHandle: ".drag-handle",
        }}
        keyboardNavigation
        onRowActivate={(mod) => selectModByKey(mod.key)}
        onRowDelete={(mod) => handleDeleteMod(mod.key)}
        getRowLabel={getRowLabel}
        getRowProps={getRowProps}
        theadCss={css`
          & th {
            font-weight: normal;
            font-size: inherit;
            opacity: 1;
          }
          & th:nth-of-type(n+3) {
            font-weight: 600;
            font-size: 0.8em;
            opacity: 0.6;
          }
        `}
      />
    </FlexCol>
  );
}
