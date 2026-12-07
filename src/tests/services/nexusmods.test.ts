import type {
  Download,
  DownloadSource,
  ManagedMod,
  NexusModsModFileInfo,
  NexusModsModInfo,
} from "@/commands/bindings";
import type { OngoingDownload } from "@/services/downloads";
import { cleanupUnusedMetadata } from "@/services/nexusmods";
import { useModsStore } from "@/stores/mods";
import { useNexusModsStore } from "@/stores/nexusmods";
import { useProfilesStore } from "@/stores/profiles";
import { ModFilesMap, ModInfoMap } from "@/utils/nexusmods";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDownloads: vi.fn<() => Download[]>(),
  getOngoingDownloads: vi.fn<() => OngoingDownload[]>(),
}));

vi.mock("@/services/downloads", () => ({
  downloadService: {
    getDownloads: mocks.getDownloads,
    getOngoingDownloads: mocks.getOngoingDownloads,
  },
}));

vi.mock("@/utils/zustand", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/utils/zustand")>()),
  syncStore: vi.fn(() => ({
    load: vi.fn().mockResolvedValue(null),
    getLoadState: vi.fn(() => ({
      isPending: false,
      hasLoaded: false,
      error: null,
    })),
    cancelSave: vi.fn(),
    onLoadResolved: vi.fn(),
    onLoadRejected: vi.fn(),
    onSaveResolved: vi.fn(),
    onSaveRejected: vi.fn(),
  })),
}));

vi.mock("@tauri-apps/api/webviewWindow", () => ({
  getCurrentWebviewWindow: vi.fn().mockReturnValue({
    label: "main",
    listen: vi.fn().mockResolvedValue(vi.fn()),
    onCloseRequested: vi.fn().mockResolvedValue(vi.fn()),
  }),
}));

vi.mock("i18next", () => ({
  t: (key: string) => key,
}));

function createMod(overrides: Partial<ManagedMod> = {}): ManagedMod {
  return {
    key: "mod-key",
    title: "Some Mod",
    folderName: "SomeMod",
    version: "1.0",
    url: "https://www.nexusmods.com/fallout76/mods/546",
    notes: "",
    enabled: true,
    options: { rootFolder: "" },
    ...overrides,
  };
}

function createModinfo(gameScopedId: number): NexusModsModInfo {
  return {
    gameDomain: "fallout76",
    gameScopedId,
    version: "1.0",
  } as NexusModsModInfo;
}

function createModfile(
  gameScopedId: number,
  fileId: number,
): NexusModsModFileInfo {
  return {
    gameDomain: "fallout76",
    gameScopedId,
    fileId,
    name: `file-${fileId}`,
    version: "1.0",
    category: null,
  };
}

function nexusSource(gameScopedId: number, fileId: number): DownloadSource {
  return {
    nexusMods: { gameDomain: "fallout76", gameScopedId, fileId },
  };
}

function createDownload(id: string, source?: DownloadSource | null): Download {
  return {
    id,
    fileName: `${id}.7z`,
    filePath: `/downloads/${id}.7z`,
    sha256sum: "abc123",
    downloadedDate: "2026-11-30T19:20:51+02:00",
    status: "downloaded",
    source: source ?? null,
  };
}

function createOngoingDownload(
  id: string,
  source?: DownloadSource,
): OngoingDownload {
  return { id, url: `https://cdn.example.com/${id}`, source, startedAt: 0 };
}

function setStores({
  mods = [],
  modinfos = [],
  modfiles = [],
}: {
  mods?: ManagedMod[];
  modinfos?: NexusModsModInfo[];
  modfiles?: NexusModsModFileInfo[];
}) {
  useModsStore.setState({ mods });
  useNexusModsStore.setState({
    modinfos: new ModInfoMap(modinfos),
    modfiles: new ModFilesMap(modfiles),
  });
  useProfilesStore.setState({ profiles: [] });
}

function remainingModinfos(): NexusModsModInfo[] {
  return useNexusModsStore.getState().modinfos.toArray();
}

function remainingModfiles(): NexusModsModFileInfo[] {
  return useNexusModsStore.getState().modfiles.toArray();
}

describe("cleanupUnusedMetadata", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getDownloads.mockReturnValue([]);
    mocks.getOngoingDownloads.mockReturnValue([]);
    setStores({});
  });

  it("removes all metadata when nothing is referenced", async () => {
    setStores({
      modinfos: [createModinfo(546), createModinfo(999)],
      modfiles: [createModfile(546, 100), createModfile(999, 200)],
    });

    await cleanupUnusedMetadata();

    expect(remainingModinfos()).toEqual([]);
    expect(remainingModfiles()).toEqual([]);
  });

  it("keeps metadata referenced by an installed mod with a nexus file id", async () => {
    setStores({
      mods: [createMod({ nexusFileId: 100 })],
      modinfos: [createModinfo(546), createModinfo(999)],
      modfiles: [createModfile(546, 100), createModfile(546, 101)],
    });

    await cleanupUnusedMetadata();

    expect(remainingModinfos().map((i) => i.gameScopedId)).toEqual([546]);
    expect(remainingModfiles().map((f) => f.fileId)).toEqual([100]);
  });

  it("keeps modinfo but removes modfiles for an installed mod without a nexus file id", async () => {
    setStores({
      mods: [createMod({ nexusFileId: null })],
      modinfos: [createModinfo(546)],
      modfiles: [createModfile(546, 100)],
    });

    await cleanupUnusedMetadata();

    expect(remainingModinfos().map((i) => i.gameScopedId)).toEqual([546]);
    expect(remainingModfiles()).toEqual([]);
  });

  it("keeps metadata referenced only by a finished download", async () => {
    mocks.getDownloads.mockReturnValue([
      createDownload("dl-1", nexusSource(777, 300)),
    ]);
    setStores({
      modinfos: [createModinfo(777), createModinfo(999)],
      modfiles: [createModfile(777, 300), createModfile(999, 400)],
    });

    await cleanupUnusedMetadata();

    expect(remainingModinfos().map((i) => i.gameScopedId)).toEqual([777]);
    expect(remainingModfiles().map((f) => f.fileId)).toEqual([300]);
  });

  it("keeps metadata referenced only by an ongoing download", async () => {
    mocks.getOngoingDownloads.mockReturnValue([
      createOngoingDownload("dl-2", nexusSource(888, 500)),
    ]);
    setStores({
      modinfos: [createModinfo(888), createModinfo(999)],
      modfiles: [createModfile(888, 500), createModfile(999, 600)],
    });

    await cleanupUnusedMetadata();

    expect(remainingModinfos().map((i) => i.gameScopedId)).toEqual([888]);
    expect(remainingModfiles().map((f) => f.fileId)).toEqual([500]);
  });

  it("ignores mods with unparseable URLs and downloads without a nexus source", async () => {
    mocks.getDownloads.mockReturnValue([
      createDownload("dl-1", null),
      createDownload("dl-2"),
    ]);
    setStores({
      mods: [
        createMod({ key: "a", url: "" }),
        createMod({ key: "b", url: "https://example.com/not-nexus" }),
      ],
      modinfos: [createModinfo(546)],
      modfiles: [createModfile(546, 100)],
    });

    await cleanupUnusedMetadata();

    expect(remainingModinfos()).toEqual([]);
    expect(remainingModfiles()).toEqual([]);
  });

  it("combines references from mods and both download lists", async () => {
    mocks.getDownloads.mockReturnValue([
      createDownload("dl-1", nexusSource(777, 300)),
    ]);
    mocks.getOngoingDownloads.mockReturnValue([
      createOngoingDownload("dl-2", nexusSource(888, 500)),
    ]);
    setStores({
      mods: [createMod({ nexusFileId: 100 })],
      modinfos: [
        createModinfo(546),
        createModinfo(777),
        createModinfo(888),
        createModinfo(999),
      ],
      modfiles: [
        createModfile(546, 100),
        createModfile(777, 300),
        createModfile(888, 500),
        createModfile(999, 600),
      ],
    });

    await cleanupUnusedMetadata();

    expect(remainingModinfos().map((i) => i.gameScopedId)).toEqual([
      546, 777, 888,
    ]);
    expect(remainingModfiles().map((f) => f.fileId)).toEqual([100, 300, 500]);
  });
});
