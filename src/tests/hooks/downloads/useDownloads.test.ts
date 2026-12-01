import type { DownloadsSnapshot } from "@/services/downloads";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listeners: new Set<() => void>(),
  snapshot: { downloads: [], ongoing: [] } as DownloadsSnapshot,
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
  },
}));

import { useDownloads } from "@/hooks/downloads";

describe("useDownloads", () => {
  beforeEach(() => {
    mocks.listeners.clear();
    mocks.snapshot = { downloads: [], ongoing: [] };
  });

  it("returns the current service snapshot", () => {
    mocks.snapshot = {
      downloads: [
        {
          id: "dl-1",
          fileName: "a.7z",
          filePath: "/downloads/a.7z",
          sha256sum: "abc",
          downloadedDate: "2026-11-30T19:20:51+02:00",
          status: "downloaded",
          source: null,
        },
      ],
      ongoing: [],
    };
    const { result } = renderHook(() => useDownloads());
    expect(result.current).toBe(mocks.snapshot);
    expect(result.current.downloads).toHaveLength(1);
  });

  it("re-renders when the service notifies its listeners", () => {
    const { result } = renderHook(() => useDownloads());
    expect(result.current.ongoing).toHaveLength(0);

    act(() => {
      mocks.snapshot = {
        downloads: [],
        ongoing: [
          { id: "dl-2", url: "https://example.com/x", startedAt: 1000 },
        ],
      };
      mocks.listeners.forEach((listener) => listener());
    });

    expect(result.current).toBe(mocks.snapshot);
    expect(result.current.ongoing).toHaveLength(1);
    expect(result.current.ongoing[0].id).toBe("dl-2");
  });
});
