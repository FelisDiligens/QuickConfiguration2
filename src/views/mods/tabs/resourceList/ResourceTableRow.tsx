import { FlexCol } from "@/components/common";
import { removeArchive } from "@/services/mods";
import { formatBytes } from "@/utils";
import { css } from "@emotion/react";
import {
  faFileCircleMinus,
  faGripVertical,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Button } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { Resource } from "./useMappedResources";

export default function ResourceTableRow({ resource }: { resource: Resource }) {
  const { t } = useTranslation();
  return (
    <tr key={resource.name} className="allow-drag" draggable={true}>
      <td className="center">
        <FontAwesomeIcon
          icon={faGripVertical}
          css={css`
            &:hover {
              cursor: grab;
            }
          `}
        />
      </td>
      <td className="expand">
        <FlexCol grow>
          <b>{resource.name}</b>
        </FlexCol>
      </td>
      <td>{resource.modName}</td>
      <td className="center">{formatBytes(resource.fileSize)}</td>
      <td className="center">
        {resource.exists
          ? t("mods.resourceListTab.table.rows.existsYes")
          : t("mods.resourceListTab.table.rows.existsNo")}
      </td>
      <td className="center">
        <Button
          variant="outline-danger"
          size="sm"
          onClick={() => removeArchive(resource.name).catch(console.error)}
        >
          <FontAwesomeIcon icon={faFileCircleMinus} />
          &nbsp;{t("mods.resourceListTab.table.rows.removeButton")}
        </Button>
      </td>
    </tr>
  );
}
