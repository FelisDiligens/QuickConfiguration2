import { FlexCol } from "@/components/common";
import { css } from "@emotion/react";
import DownloadsTable from "./DownloadsTable";
import StatusRow from "./StatusRow";
import ToolRow from "./ToolRow";

export default function DownloadsTab() {
  return (
    <FlexCol
      gap="0"
      css={css`
        flex-grow: 1;
        overflow: hidden;
      `}
    >
      <ToolRow />
      <DownloadsTable />
      <StatusRow />
    </FlexCol>
  );
}
