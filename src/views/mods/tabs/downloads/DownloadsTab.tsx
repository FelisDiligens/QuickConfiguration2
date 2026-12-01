import { FlexCol } from "@/components/common";
import { css } from "@emotion/react";
import DownloadsTable from "./DownloadsTable";
import StatusRow from "./StatusRow";

export default function DownloadsTab() {
  return (
    <FlexCol
      gap="0"
      css={css`
        flex-grow: 1;
        overflow: hidden;
      `}
    >
      <DownloadsTable />
      <StatusRow />
    </FlexCol>
  );
}
