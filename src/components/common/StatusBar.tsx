import { css } from "@emotion/react";
import { ReactNode } from "react";

export function StatusBar(props: { children: ReactNode }) {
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
      {props.children}
    </div>
  );
}
