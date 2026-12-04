import { useDragAndDrop } from "@/hooks/useDragAndDrop";
import { css } from "@emotion/react";
import { Dispatch, SetStateAction, useRef } from "react";
import { Table } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import ResourceTableRow from "./ResourceTableRow";
import { Resource } from "./useMappedResources";

export default function ResourceTable(props: {
  resources: Resource[];
  setResources: Dispatch<SetStateAction<Resource[]>>;
}) {
  const { t } = useTranslation();
  const dndParentRef = useRef<HTMLTableSectionElement | null>(null);

  useDragAndDrop(props.resources, props.setResources, dndParentRef);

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
              {t("mods.resourceListTab.table.header.archiveName")}
            </th>
            <th>{t("mods.resourceListTab.table.header.modName")}</th>
            <th className="center">
              {t("mods.resourceListTab.table.header.fileSize")}
            </th>
            <th className="center">
              {t("mods.resourceListTab.table.header.exists")}
            </th>
            <th className="center">
              {t("mods.resourceListTab.table.header.actions")}
            </th>
          </tr>
        </thead>
        <tbody ref={dndParentRef}>
          {props.resources.map((resource) => (
            <ResourceTableRow key={resource.name} resource={resource} />
          ))}
        </tbody>
      </Table>
    </div>
  );
}
