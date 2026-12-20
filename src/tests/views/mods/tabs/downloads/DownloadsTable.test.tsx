import type { DownloadsSnapshot } from "@/services/downloads";
import DownloadsTable from "@/views/mods/tabs/downloads/DownloadsTable";
import { fireEvent, render, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const mocks = vi.hoisted(() => ({
  listeners: new Set<() => void>(),
  snapshot: { downloads: [], ongoing: [] } as DownloadsSnapshot,
  modinfos: new Map(),
  modfiles: new Map(),
}));

vi.mock("@/services/downloads", () => ({
  downloadService: {
    subscribe: (listener: () => void) => {
      mocks.listeners.add(listener);
      return () => {
        mocks.listeners.delete(listener);
      };
    },
    getSnapshot: () => mocks.snapshot,
    cancelDownload: vi.fn(),
  },
}));

vi.mock("@/hooks/nexusmods/useModinfos", () => ({
  default: () => ({
    modinfos: mocks.modinfos,
    modfiles: mocks.modfiles,
    error: undefined,
    isPending: false,
  }),
}));

vi.mock("@/views/mods/tabs/downloads/table/actions", () => ({
  deleteDownload: vi.fn(),
  installDownload: vi.fn(),
  showInFolder: vi.fn(),
}));

function getBodyRows(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLTableRowElement>("tbody tr"),
  );
}

describe("DownloadsTable", () => {
  beforeEach(() => {
    mocks.listeners.clear();
    mocks.snapshot = {
      downloads: [],
      ongoing: [
        {
          id: "dl-1",
          url: "https://example.com/b.7z",
          fileName: "b.7z",
          startedAt: 2000,
        },
        {
          id: "dl-2",
          url: "https://example.com/a.7z",
          fileName: "a.7z",
          startedAt: 1000,
        },
      ],
    };
  });

  it("renders one row per download with kind-prefixed data-row-ids", () => {
    const { container } = render(<DownloadsTable />);
    const rows = getBodyRows(container);

    expect(rows).toHaveLength(2);
    // Ongoing downloads are sorted by start time, newest first:
    expect(rows.map((row) => row.getAttribute("data-row-id"))).toEqual([
      "ongoing-dl-1",
      "ongoing-dl-2",
    ]);
    expect(container).toHaveTextContent("b.7z");
    expect(container).toHaveTextContent("a.7z");
  });

  it("sorts rows when a sortable header is clicked", () => {
    const { container } = render(<DownloadsTable />);
    const header = within(container.querySelector("thead") as HTMLElement);
    const fileNameHeader = header.getByText(
      "mods.downloadsTab.table.header.fileName",
    );

    fireEvent.click(fileNameHeader);

    // Sorted by file name ascending, overriding the start-time order:
    expect(
      getBodyRows(container).map((row) => row.getAttribute("data-row-id")),
    ).toEqual(["ongoing-dl-2", "ongoing-dl-1"]);
  });
});
