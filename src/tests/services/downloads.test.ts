import type {
  Download,
  DownloadProgress,
  Downloads,
  NexusModsDownloadLink,
  NexusModsModFile,
  NexusModsModFiles,
} from "@/commands/bindings";
import type { DownloadsSnapshot } from "@/services/downloads";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  downloadWithProgress: vi.fn(),
  getDownloads: vi.fn(),
  addDownload: vi.fn(),
  setDownloadStatus: vi.fn(),
  deleteDownload: vi.fn(),
  downloadAbortEmit: vi.fn(),
  openModal: vi.fn(),
  progressListeners: new Set<(event: { payload: DownloadProgress }) => void>(),
  downloadsChangedListeners: new Set<(event: { payload: Downloads }) => void>(),
}));

vi.mock("@/commands/bindings", () => ({
  commands: {
    downloadWithProgress: mocks.downloadWithProgress,
  },
  events: {
    downloadProgress: {
      listen: (callback: (event: { payload: DownloadProgress }) => void) => {
        mocks.progressListeners.add(callback);
        return Promise.resolve(() => {
          mocks.progressListeners.delete(callback);
        });
      },
    },
    downloadsChanged: {
      listen: (callback: (event: { payload: Downloads }) => void) => {
        mocks.downloadsChangedListeners.add(callback);
        return Promise.resolve(() => {
          mocks.downloadsChangedListeners.delete(callback);
        });
      },
    },
  },
}));

vi.mock("@/commands/downloads", () => ({
  default: {
    getDownloads: mocks.getDownloads,
    addDownload: mocks.addDownload,
    setDownloadStatus: mocks.setDownloadStatus,
    deleteDownload: mocks.deleteDownload,
    events: {
      downloadAbort: {
        emit: mocks.downloadAbortEmit.mockResolvedValue(undefined),
      },
    },
  },
}));

vi.mock("@/hooks/useModal", () => ({
  openModal: mocks.openModal,
}));

vi.unmock("@tauri-apps/plugin-os");
vi.mock("@tauri-apps/plugin-os", () => ({
  platform: vi.fn(() => "linux"),
}));

vi.mock("@/commands/errors", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/commands/errors")>()),
  commandErrorToString: (error: unknown) => String(error),
}));

vi.mock("i18next", () => ({
  t: (key: string) => key,
}));

vi.mock("@/utils/zustand", () => ({
  syncStore: vi.fn().mockReturnValue({
    load: vi.fn().mockResolvedValue(null),
    cancelSave: vi.fn(),
  }),
}));

vi.mock("@/components/modals/mods/modDownload/ChooseCDNLinkModal", () => ({
  default: () => null,
}));
vi.mock("@/components/modals/mods/modDownload/PickModFileModal", () => ({
  default: () => null,
}));

function makeDownload(id: string, overrides: Partial<Download> = {}): Download {
  return {
    id,
    fileName: `${id}.7z`,
    filePath: `/downloads/${id}.7z`,
    sha256sum: "abc123",
    downloadedDate: "2026-11-30T19:20:51+02:00",
    status: "downloaded",
    source: null,
    ...overrides,
  };
}

function makeProgress(id: string, percent: number): DownloadProgress {
  return {
    id,
    downloadedBytes: String(Math.round(percent * 100)),
    totalBytes: "100",
    percent,
  };
}

function emitProgress(payload: DownloadProgress) {
  mocks.progressListeners.forEach((listener) => listener({ payload }));
}

function emitDownloadsChanged(payload: Downloads) {
  mocks.downloadsChangedListeners.forEach((listener) => listener({ payload }));
}

async function importService() {
  vi.resetModules();
  const serviceModule = await import("@/services/downloads");
  const toastsModule = await import("@/stores/toasts");
  const settingsModule = await import("@/stores/settings");
  return {
    downloadService: serviceModule.downloadService,
    useToastsStore: toastsModule.useToastsStore,
    useSettingsStore: settingsModule.useSettingsStore,
  };
}

type ServiceContext = Awaited<ReturnType<typeof importService>>;

function toasts(ctx: ServiceContext) {
  return ctx.useToastsStore.getState().toasts;
}

function snapshot(ctx: ServiceContext): DownloadsSnapshot {
  return ctx.downloadService.getSnapshot();
}

describe("DownloadService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.progressListeners.clear();
    mocks.downloadsChangedListeners.clear();
    mocks.getDownloads.mockResolvedValue({ downloads: [] });
    mocks.addDownload.mockImplementation((id: string, filePath: string) =>
      Promise.resolve(makeDownload(id, { filePath })),
    );
  });

  it("loads persisted downloads on startup", async () => {
    mocks.getDownloads.mockResolvedValue({ downloads: [makeDownload("a")] });
    const ctx = await importService();
    await vi.waitFor(() =>
      expect(snapshot(ctx).downloads.map((d) => d.id)).toEqual(["a"]),
    );
  });

  it("updates downloads when a downloads-changed event fires", async () => {
    const ctx = await importService();
    await vi.waitFor(() => expect(mocks.getDownloads).toHaveBeenCalled());
    emitDownloadsChanged({ downloads: [makeDownload("b")] });
    expect(snapshot(ctx).downloads.map((d) => d.id)).toEqual(["b"]);
  });

  it("startDownload adds an ongoing entry, fires a started toast and calls the download command with the id", async () => {
    const ctx = await importService();
    ctx.useSettingsStore.setState((state) => ({
      modManager: { ...state.modManager, downloadPath: "/downloads" },
    }));
    let resolveDownload!: (path: string) => void;
    mocks.downloadWithProgress.mockImplementationOnce(
      () => new Promise<string>((resolve) => (resolveDownload = resolve)),
    );

    const id = ctx.downloadService.startDownload({
      url: "https://cdn.example.com/file.7z",
      fileName: "file.7z",
    });

    expect(snapshot(ctx).ongoing.map((d) => d.id)).toEqual([id]);
    expect(mocks.downloadWithProgress).toHaveBeenCalledWith(
      "https://cdn.example.com/file.7z",
      "/downloads",
      id,
    );
    const started = toasts(ctx).find(
      (toast) => toast.title === "mods.downloadsTab.toasts.downloadStarted",
    );
    expect(started).toMatchObject({ text: "file.7z", variant: "secondary" });

    resolveDownload("/downloads/file.7z");
  });

  it("commits a completed download via addDownload, fires a completed toast and removes the ongoing entry", async () => {
    const ctx = await importService();
    ctx.useSettingsStore.setState((state) => ({
      modManager: { ...state.modManager, downloadPath: "/downloads" },
    }));
    mocks.downloadWithProgress.mockResolvedValue("/downloads/file.7z");

    const id = ctx.downloadService.startDownload({
      url: "https://cdn.example.com/file.7z",
      fileName: "file.7z",
      source: {
        nexusMods: { gameDomain: "fallout76", gameScopedId: 42, fileId: 123 },
      },
    });

    await vi.waitFor(() =>
      expect(mocks.addDownload).toHaveBeenCalledWith(
        id,
        "/downloads/file.7z",
        {
          nexusMods: { gameDomain: "fallout76", gameScopedId: 42, fileId: 123 },
        },
        null,
      ),
    );
    await vi.waitFor(() =>
      expect(snapshot(ctx).ongoing.map((d) => d.id)).toEqual([]),
    );
    const completed = toasts(ctx).find(
      (toast) => toast.title === "mods.downloadsTab.toasts.downloadCompleted",
    );
    expect(completed).toMatchObject({ text: "file.7z", variant: "success" });
  });

  it("routes progress events to the matching ongoing download by id", async () => {
    const ctx = await importService();
    ctx.useSettingsStore.setState((state) => ({
      modManager: { ...state.modManager, downloadPath: "/downloads" },
    }));
    mocks.downloadWithProgress.mockImplementation(
      () => new Promise<string>(() => undefined),
    );

    const id1 = ctx.downloadService.startDownload({ url: "https://a/1" });
    const id2 = ctx.downloadService.startDownload({ url: "https://b/2" });

    emitProgress(makeProgress(id1, 0.5));
    expect(
      snapshot(ctx).ongoing.find((d) => d.id === id1)?.progress?.percent,
    ).toBe(0.5);
    expect(
      snapshot(ctx).ongoing.find((d) => d.id === id2)?.progress,
    ).toBeUndefined();

    emitProgress(makeProgress("unknown-id", 0.9));
    expect(
      snapshot(ctx).ongoing.find((d) => d.id === id2)?.progress,
    ).toBeUndefined();
  });

  it("fires a danger toast and keeps the entry with an error when the download fails", async () => {
    const ctx = await importService();
    ctx.useSettingsStore.setState((state) => ({
      modManager: { ...state.modManager, downloadPath: "/downloads" },
    }));
    mocks.downloadWithProgress.mockRejectedValue(new Error("network down"));

    const id = ctx.downloadService.startDownload({ url: "https://a/1" });

    await vi.waitFor(() =>
      expect(
        toasts(ctx).find(
          (toast) => toast.title === "mods.downloadsTab.toasts.downloadFailed",
        )?.variant,
      ).toBe("danger"),
    );
    expect(mocks.addDownload).not.toHaveBeenCalled();
    const entry = snapshot(ctx).ongoing.find((d) => d.id === id);
    expect(entry).toBeDefined();
    expect(entry?.error).toBeTruthy();
  });

  it("processes interventions FIFO and opens only one modal at a time", async () => {
    const ctx = await importService();
    const linkA: NexusModsDownloadLink = {
      name: "CDN A",
      shortName: "A",
      uri: "https://cdn-a/1",
    };
    const linkB: NexusModsDownloadLink = {
      name: "CDN B",
      shortName: "B",
      uri: "https://cdn-b/1",
    };
    const modFiles: NexusModsModFiles = { fileUpdates: [], files: [] };
    const pickedFile = { fileId: 5, name: "picked.7z" } as NexusModsModFile;

    let resolveModal1!: (value: unknown) => void;
    let resolveModal2!: (value: unknown) => void;
    mocks.openModal
      .mockImplementationOnce(
        () => new Promise((resolve) => (resolveModal1 = resolve)),
      )
      .mockImplementationOnce(
        () => new Promise((resolve) => (resolveModal2 = resolve)),
      );

    const p1 = ctx.downloadService.enqueueIntervention("dl-1", {
      type: "pick-cdn",
      links: [linkA, linkB],
    });
    const p2 = ctx.downloadService.enqueueIntervention("dl-2", {
      type: "pick-file",
      modTitle: "Some Mod",
      modFiles,
    });

    await vi.waitFor(() => expect(mocks.openModal).toHaveBeenCalledTimes(1));
    expect(mocks.openModal).toHaveBeenLastCalledWith(expect.anything(), {
      links: [linkA, linkB],
    });

    resolveModal1(linkA);
    await expect(p1).resolves.toBe(linkA);

    await vi.waitFor(() => expect(mocks.openModal).toHaveBeenCalledTimes(2));
    expect(mocks.openModal).toHaveBeenLastCalledWith(expect.anything(), {
      modTitle: "Some Mod",
      modFiles,
    });

    resolveModal2(pickedFile);
    await expect(p2).resolves.toBe(pickedFile);
  });

  it("cancelDownload emits a download-abort event, removes the ongoing entry and resolves the queued intervention with undefined", async () => {
    const ctx = await importService();
    let resolveModal!: (value: unknown) => void;
    mocks.openModal.mockImplementationOnce(
      () => new Promise((resolve) => (resolveModal = resolve)),
    );

    ctx.downloadService.startDownload({ url: "https://a/1" });
    const id = snapshot(ctx).ongoing[0].id;

    const intervention = ctx.downloadService.enqueueIntervention(id, {
      type: "pick-cdn",
      links: [],
    });
    await vi.waitFor(() => expect(mocks.openModal).toHaveBeenCalledTimes(1));
    expect(snapshot(ctx).ongoing[0].waitingForIntervention).toBe(true);

    ctx.downloadService.cancelDownload(id);
    expect(mocks.downloadAbortEmit).toHaveBeenCalledWith({ id });
    await expect(intervention).resolves.toBeUndefined();
    expect(snapshot(ctx).ongoing.map((d) => d.id)).toEqual([]);

    resolveModal(undefined);
  });

  it("removes the ongoing entry with a canceled toast when the Rust side reports the download as canceled", async () => {
    const ctx = await importService();
    ctx.useSettingsStore.setState((state) => ({
      modManager: { ...state.modManager, downloadPath: "/downloads" },
    }));
    mocks.downloadWithProgress.mockRejectedValue({
      type: "DownloadError",
      message: "Download canceled",
      variant: "Canceled",
    });

    ctx.downloadService.startDownload({
      url: "https://a/1",
      fileName: "file.7z",
    });

    await vi.waitFor(() =>
      expect(snapshot(ctx).ongoing.map((d) => d.id)).toEqual([]),
    );
    expect(mocks.addDownload).not.toHaveBeenCalled();
    const canceled = toasts(ctx).find(
      (toast) => toast.title === "mods.downloadsTab.toasts.downloadCanceled",
    );
    expect(canceled).toMatchObject({ text: "file.7z", variant: "secondary" });
    expect(
      toasts(ctx).find(
        (toast) => toast.title === "mods.downloadsTab.toasts.downloadFailed",
      ),
    ).toBeUndefined();
  });
});
