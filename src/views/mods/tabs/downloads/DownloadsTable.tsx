import {
  DataTable,
  DataTableSearchBar,
  TableColumn,
} from "@/components/common";
import { formatBytes } from "@/utils";
import { css } from "@emotion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { deleteDownload } from "./table/actions";
import { ActionsCell, StatusCell } from "./table/cells";
import { DownloadRowData, useMappedDownloads } from "./useMappedDownloads";

// Ongoing and completed downloads can share an id (a completed download
// reuses its ongoing download's id), so the row kind is part of the key.
const downloadRowKey = (row: DownloadRowData) =>
  `${row.kind}-${row.download.id}`;

export default function DownloadsTable() {
  const { t } = useTranslation();
  const { mappedDownloads } = useMappedDownloads();
  const [filter, setFilter] = useState("");

  const columns = useMemo<TableColumn<DownloadRowData, unknown>[]>(
    () => [
      {
        name: "status",
        header: "",
        selector: (row) => row.kind,
        align: "center",
        cell: StatusCell,
      },
      {
        name: "fileName",
        header: t("mods.downloadsTab.table.header.fileName"),
        selector: (row) => row.displayFileName,
        filterable: true,
        sortable: true,
        grow: true,
      },
      {
        name: "fileVersion",
        header: t("mods.downloadsTab.table.header.fileVersion"),
        selector: (row) => row.fileVersion ?? "—",
        sortable: true,
        align: "center",
      },
      {
        name: "fileSize",
        header: t("mods.downloadsTab.table.header.fileSize"),
        selector: (row) =>
          row.kind === "ongoing"
            ? (row.formattedProgress ?? "—")
            : row.fileSize != null
              ? formatBytes(row.fileSize)
              : "—",
        sortValue: (row) =>
          row.kind === "ongoing"
            ? (row.downloadedBytes ?? -1)
            : (row.fileSize ?? -1),
        sortable: true,
        align: "center",
      },
      {
        name: "fileTime",
        header: t("mods.downloadsTab.table.header.fileTime"),
        selector: (row) => row.formattedDateTime,
        sortValue: (row) => row.dateTimeStamp,
        sortable: true,
        align: "center",
      },
      {
        name: "actions",
        header: t("mods.downloadsTab.table.header.actions"),
        selector: () => "",
        align: "center",
        cell: ActionsCell,
      },
    ],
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
        data={mappedDownloads}
        filter={filter}
        onFilterChange={setFilter}
        dataKey={downloadRowKey}
        keyboardNavigation
        onRowDelete={(row) => {
          if (row.kind === "completed") void deleteDownload(row.download, t);
        }}
        getRowLabel={(row) => row.displayFileName}
      />
    </div>
  );
}
