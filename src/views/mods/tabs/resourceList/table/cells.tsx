import { removeArchive } from "@/services/mods";
import { css } from "@emotion/react";
import {
  faFileCircleMinus,
  faGripVertical,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Button } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { Resource } from "../useMappedResources";

export function DragHandleCell() {
  return (
    <FontAwesomeIcon
      icon={faGripVertical}
      css={css`
        &:hover {
          cursor: grab;
        }
      `}
    />
  );
}

export function ArchiveNameCell(props: { resource: Resource }) {
  return <b>{props.resource.name}</b>;
}

export function ActionsCell(props: { resource: Resource }) {
  const { t } = useTranslation();
  return (
    <Button
      variant="outline-danger"
      size="sm"
      onClick={() => removeArchive(props.resource.name).catch(console.error)}
    >
      <FontAwesomeIcon icon={faFileCircleMinus} />
      &nbsp;{t("mods.resourceListTab.table.rows.removeButton")}
    </Button>
  );
}
