import { NexusModsModInfo } from "@/commands/bindings";
import {
  DataTable,
  DataTableHandle,
  DataTableSearchBar,
  FlexCol,
  type TableColumn,
} from "@/components/common";
import { deleteMod } from "@/services/mods";
import { useModsStore } from "@/stores/mods";
import { css } from "@emotion/react";
import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { selectModByKey } from "./table/actions";
import {
  ActionsCell,
  DragHandleCell,
  EnableAllHeaderCell,
  EnableModCell,
  EndorsementCell,
  ModNameCell,
  RootFolderCell,
  StatusCell,
  VersionCell,
} from "./table/cells";
import { ModRowData, useMappedMods } from "./useMappedMods";

const modRowKey = (row: ModRowData) => row.mod.key;

function getDeploymentStatusTranslation(
  deploymentStatus: ModRowData["deploymentStatus"],
  t: ReturnType<typeof useTranslation>["t"],
) {
  switch (deploymentStatus) {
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
}

function getEndorseStatusTranslation(
  endorseStatus: NexusModsModInfo["endorseStatus"] | undefined,
  t: ReturnType<typeof useTranslation>["t"],
) {
  switch (endorseStatus) {
    case "Endorsed":
      return t("mods.modOrderTab.table.rows.endorsed");
    case "Abstained":
      return t("mods.modOrderTab.table.rows.abstained");
    case "Undecided":
      return t("mods.modOrderTab.table.rows.undecided");
    default:
      return "—";
  }
}

/** Sort rank for the endorsement column: Endorsed first, unendorsed last. */
function getEndorsementRank(
  endorseStatus: NexusModsModInfo["endorseStatus"] | undefined,
): number {
  switch (endorseStatus) {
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

export default function ModTable() {
  const { t } = useTranslation();
  const tableRef = useRef<DataTableHandle<ModRowData>>(null);
  const mods = useModsStore((store) => store.mods);
  const { mappedMods, setMappedMods } = useMappedMods();
  const [filter, setFilter] = useState("");
  const selectedModKey = useModsStore((store) => store.selectedModKey);

  const getFilteredRows = useCallback(
    () => tableRef.current?.getFilteredRows() ?? [],
    [],
  );

  const enabledModCount = useMemo(
    () => mods?.filter((mod) => mod.enabled)?.length || 0,
    [mods],
  );

  const handleDeleteMod = useCallback((modKey: string) => {
    deleteMod(modKey).catch(console.error);
  }, []);

  const columns = useMemo<TableColumn<ModRowData, unknown>[]>(
    () => [
      {
        name: "dragHandle",
        header: "",
        selector: () => "",
        align: "center",
        css: css`
            padding: 0 !important;
          `,
        cell: DragHandleCell,
      },
      {
        name: "enabled",
        selector: (row) => row.mod.enabled,
        align: "center",
        header: (
          <EnableAllHeaderCell
            enabledModCount={enabledModCount}
            getFilteredRows={getFilteredRows}
          />
        ),
        cell: ({ row }) => <EnableModCell mod={row.mod} />,
      },
      {
        name: "modName",
        header: t("mods.modOrderTab.table.header.modName"),
        selector: (mod) => mod.displayName,
        filterable: true,
        sortable: true,
        grow: true,
        cell: ({ row }) => <ModNameCell row={row} />,
      },
      {
        name: "version",
        header: t("mods.modOrderTab.table.header.version"),
        selector: (row) => row.mod.version,
        sortFn: "alphanumeric",
        sortable: true,
        align: "center",
        cell: ({ row }) => <VersionCell row={row} />,
      },
      {
        name: "status",
        header: t("mods.modOrderTab.table.header.status"),
        selector: (mod) => mod.deploymentStatus,
        sortable: true,
        align: "center",
        cell: ({ row }) => <StatusCell row={row} />,
      },
      {
        name: "rootFolder",
        header: t("mods.modOrderTab.table.header.rootFolder"),
        selector: (row) => row.mod.options.rootFolder || ".",
        sortable: true,
        align: "center",
        cell: ({ row }) => <RootFolderCell mod={row.mod} />,
      },
      {
        name: "endorsement",
        header: t("mods.modOrderTab.table.header.endorsement"),
        selector: (row) => row.endorseStatus,
        sortValue: (row) => getEndorsementRank(row.endorseStatus),
        sortable: true,
        align: "center",
        cell: ({ row }) => <EndorsementCell row={row} />,
      },
      {
        name: "actions",
        header: t("mods.modOrderTab.table.header.actions"),
        selector: () => "",
        align: "center",
        cell: ({ row }) => <ActionsCell row={row} />,
      },
    ],
    [enabledModCount, getFilteredRows, t],
  );

  const getRowProps = useCallback(
    (row: ModRowData) => {
      const rootFolder = row.mod.options.rootFolder || ".";
      const description = [
        t("common.mod", { count: 1 }),
        row.displayName
          ? row.displayName + t("common.aVersion", { version: row.mod.version })
          : undefined,
        getDeploymentStatusTranslation(row.deploymentStatus, t),
        t("mods.modOrderTab.table.header.rootFolder") + " " + rootFolder,
        row?.endorseStatus
          ? t("mods.modOrderTab.table.header.endorsement") +
            ": " +
            getEndorseStatusTranslation(row.endorseStatus, t)
          : undefined,
      ]
        .filter((x) => !!x)
        .join(", ");
      const selected = selectedModKey === row.mod.key;
      return {
        className: [selected ? "selected" : undefined, "allow-drag"]
          .filter((x) => !!x)
          .join(" "),
        draggable: true,
        "aria-selected": selected,
        "aria-label": description,
      };
    },
    [t, selectedModKey],
  );

  return (
    <FlexCol grow css={css`overflow-x: auto;`}>
      <DataTableSearchBar
        value={filter}
        onChange={setFilter}
        placeholder={t("mods.modOrderTab.searchForMod")}
      />
      <DataTable
        ref={tableRef}
        columns={columns}
        data={mappedMods}
        filter={filter}
        onFilterChange={setFilter}
        dataKey={modRowKey}
        rowReordering={{
          values: mappedMods,
          setValues: setMappedMods,
          dragHandle: ".drag-handle",
        }}
        keyboardNavigation
        onRowActivate={(row) => selectModByKey(row.mod.key)}
        onRowDelete={(row) => handleDeleteMod(row.mod.key)}
        getRowLabel={(row) => row.displayName}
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
