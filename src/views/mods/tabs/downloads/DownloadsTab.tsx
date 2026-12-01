import { FlexCol } from "@/components/common";
import { useDownloads } from "@/hooks/downloads";
import { css } from "@emotion/react";
import { useTranslation } from "react-i18next";
import DownloadsTable from "./DownloadsTable";

export default function DownloadsTab() {
  const { t } = useTranslation();
  const { downloads, ongoing } = useDownloads();

  return (
    <FlexCol
      gap="0.5rem"
      css={css`
        flex-grow: 1;
        overflow: hidden;
      `}
    >
      <div
        css={css`
          font-size: 0.9em;
          opacity: 0.7;
          padding: 0 4px;
        `}
      >
        {t("mods.downloadsTab.summary", {
          ongoing: ongoing.length,
          completed: downloads.length,
        })}
      </div>
      <DownloadsTable />
    </FlexCol>
  );
}
