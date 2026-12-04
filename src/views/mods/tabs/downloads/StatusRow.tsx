import { useDownloads } from "@/hooks/downloads";
import { css } from "@emotion/react";
import {
  faCheck,
  faDownload,
  faSpinner,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Badge } from "react-bootstrap";
import { useTranslation } from "react-i18next";

export default function StatusRow() {
  const { t } = useTranslation();
  const { downloads, ongoing } = useDownloads();

  return (
    <div
      css={css`
        display: flex;
        flex: 0 0 auto;
        padding: 5px;
        gap: 10px;
        overflow-x: auto;
        height: 30px;
        background-color: var(--bs-tertiary-bg);
      `}
    >
      <Badge bg="secondary">
        {ongoing.length > 0 ? (
          <FontAwesomeIcon icon={faSpinner} spin />
        ) : (
          <FontAwesomeIcon icon={faCheck} />
        )}
        &nbsp;
        {t("mods.downloadsTab.statusbar.ongoing", { count: ongoing.length })}
      </Badge>
      <Badge bg="secondary">
        <FontAwesomeIcon icon={faDownload} />
        &nbsp;
        {t("mods.downloadsTab.statusbar.completed", {
          count: downloads.length,
        })}
      </Badge>
    </div>
  );
}
