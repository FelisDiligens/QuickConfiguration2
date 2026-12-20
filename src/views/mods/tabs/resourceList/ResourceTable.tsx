import {
  DataTable,
  DataTableSearchBar,
  type TableColumn,
} from "@/components/common";
import { removeArchive } from "@/services/mods";
import { formatBytes } from "@/utils";
import { css } from "@emotion/react";
import {
  Dispatch,
  SetStateAction,
  useCallback,
  useMemo,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { ActionsCell, ArchiveNameCell, DragHandleCell } from "./table/cells";
import { Resource } from "./useMappedResources";

const resourceRowKey = (resource: Resource) => resource.name;

export default function ResourceTable(props: {
  resources: Resource[];
  setResources: Dispatch<SetStateAction<Resource[]>>;
}) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState("");

  const columns = useMemo<TableColumn<Resource, unknown>[]>(
    () => [
      {
        name: "dragHandle",
        header: "",
        selector: () => "",
        align: "center",
        cell: DragHandleCell,
      },
      {
        name: "archiveName",
        header: t("mods.resourceListTab.table.header.archiveName"),
        selector: (resource) => resource.name,
        filterable: true,
        sortable: true,
        grow: true,
        cell: ({ row: resource }) => <ArchiveNameCell resource={resource} />,
      },
      {
        name: "modName",
        header: t("mods.resourceListTab.table.header.modName"),
        selector: (resource) => resource.modName,
        sortable: true,
      },
      {
        name: "fileSize",
        header: t("mods.resourceListTab.table.header.fileSize"),
        selector: (resource) => resource.fileSize,
        sortable: true,
        align: "center",
        cell: ({ row: resource }) => formatBytes(resource.fileSize),
      },
      {
        name: "exists",
        header: t("mods.resourceListTab.table.header.exists"),
        selector: (resource) => resource.exists,
        sortable: true,
        align: "center",
        cell: ({ row: resource }) =>
          resource.exists
            ? t("mods.resourceListTab.table.rows.existsYes")
            : t("mods.resourceListTab.table.rows.existsNo"),
      },
      {
        name: "actions",
        header: t("mods.resourceListTab.table.header.actions"),
        selector: () => "",
        align: "center",
        cell: ({ row: resource }) => <ActionsCell resource={resource} />,
      },
    ],
    [t],
  );

  const getRowProps = useCallback(
    () => ({ className: "allow-drag", draggable: true }),
    [],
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
        placeholder={t("mods.resourceListTab.searchForArchive")}
      />
      <DataTable
        columns={columns}
        data={props.resources}
        filter={filter}
        onFilterChange={setFilter}
        dataKey={resourceRowKey}
        rowReordering={{
          values: props.resources,
          setValues: props.setResources,
        }}
        keyboardNavigation
        onRowDelete={(resource) => {
          removeArchive(resource.name).catch(console.error);
        }}
        getRowLabel={(resource) => resource.name}
        getRowProps={getRowProps}
      />
    </div>
  );
}
