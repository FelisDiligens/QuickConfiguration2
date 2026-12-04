import { StatusBar } from "@/components/common";
import { useDownloads } from "@/hooks/downloads";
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
    <StatusBar>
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
    </StatusBar>
  );
}
