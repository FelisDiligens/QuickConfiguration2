import { commands } from "@/commands/bindings";
import { type AnyError, commandErrorToString } from "@/commands/errors";
import { useDownloads } from "@/hooks/downloads";
import useModinfos from "@/hooks/nexusmods/useModinfos";
import { sortDownloadRows } from "@/utils/downloads";
import { css } from "@emotion/react";
import { useEffect, useMemo, useState } from "react";
import { Table } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { DownloadsTableRow } from "./DownloadsTableRow";
import { FileSizes } from "./types";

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
            <DownloadsTableRow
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
