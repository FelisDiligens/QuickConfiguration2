import type {
  ManagedMod,
  ModInstallationState,
  NexusModsModInfo,
} from "@/commands/bindings";
import { useModsStore } from "@/stores/mods";
import { useSettingsStore } from "@/stores/settings";
import { useMappedMods } from "@/views/mods/tabs/modOrder/useMappedMods";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/stores/mods", async () => {
  const { create } = await import("zustand");
  return {
    useModsStore: create<{
      mods: ManagedMod[];
      state: ModInstallationState[];
      setMods: (
        mods: ManagedMod[] | ((prev: ManagedMod[]) => ManagedMod[]),
      ) => void;
    }>()((set, get) => ({
      mods: [],
      state: [],
      setMods: (mods) =>
        set({
          mods: typeof mods === "function" ? mods(get().mods) : mods,
        }),
    })),
  };
});

vi.mock("@/stores/settings", async () => {
  const { create } = await import("zustand");
  return {
    useSettingsStore: create<{
      modManager: { showNexusModsTitle: boolean };
    }>()(() => ({
      modManager: { showNexusModsTitle: true },
    })),
  };
});

const mocks = vi.hoisted(() => ({
  modinfos: new Map<ManagedMod, NexusModsModInfo>(),
  modfiles: new Map<ManagedMod, unknown>(),
}));

vi.mock("@/hooks/nexusmods/useModinfos", () => ({
  default: () => ({
    modinfos: mocks.modinfos,
    modfiles: mocks.modfiles,
    error: undefined,
    isPending: false,
  }),
}));

// The mocked settings store is typed as the real one, so setting the
// mock-only `modManager` shape requires a cast:
function setShowNexusModsTitle(showNexusModsTitle: boolean) {
  (
    useSettingsStore as unknown as {
      setState: (state: {
        modManager: { showNexusModsTitle: boolean };
      }) => void;
    }
  ).setState({ modManager: { showNexusModsTitle } });
}

function createMod(key: string, title: string): ManagedMod {
  return {
    key,
    title,
    folderName: `folder-${key}`,
    version: "1.0",
    url: "",
    notes: "",
    enabled: true,
    options: { rootFolder: "" },
  };
}

function createModinfo(name: string, author: string): NexusModsModInfo {
  return {
    gameScopedId: 1,
    gameDomain: "fallout76",
    name,
    summary: null,
    version: "2.0",
    author,
    uploadedBy: author,
    pictureUrl: null,
    thumbnailFilename: null,
    endorsementCount: 0,
    endorseStatus: "Endorsed",
    containsAdultContent: false,
    available: true,
    createdTime: "",
    updatedTime: "",
    lastAccessTime: "",
  };
}

beforeEach(() => {
  mocks.modinfos.clear();
  mocks.modfiles.clear();
  useModsStore.setState({ mods: [], state: [] });
  setShowNexusModsTitle(true);
});

describe("useMappedMods", () => {
  it("derives row data (display name, author, status) around the store's mod object", () => {
    const mod = createMod("mod-1", "Local Title");
    mocks.modinfos.set(mod, createModinfo("Nexus Title", "Some Author"));
    useModsStore.setState({ mods: [mod], state: [] });

    const { result } = renderHook(() => useMappedMods());

    expect(result.current.mappedMods).toHaveLength(1);
    const row = result.current.mappedMods[0];
    expect(row.mod).toBe(mod);
    expect(row.displayName).toBe("Nexus Title");
    expect(row.author).toBe("Some Author");
    expect(row.deploymentStatus).toBe("deployPending");
    expect(row.needsDeployment).toBe(true);
    expect(row.endorseStatus).toBe("Endorsed");
  });

  it("falls back to the mod title when showNexusModsTitle is off", () => {
    const mod = createMod("mod-1", "Local Title");
    mocks.modinfos.set(mod, createModinfo("Nexus Title", "Some Author"));
    useModsStore.setState({ mods: [mod], state: [] });
    setShowNexusModsTitle(false);

    const { result } = renderHook(() => useMappedMods());

    expect(result.current.mappedMods[0].displayName).toBe("Local Title");
  });

  it("writes reordered rows back to the store as the original ManagedMod objects, without derived fields", () => {
    const mod1 = createMod("mod-1", "Mod One");
    const mod2 = createMod("mod-2", "Mod Two");
    const mod3 = createMod("mod-3", "Mod Three");
    mocks.modinfos.set(mod2, createModinfo("Nexus Two", "Author Two"));
    useModsStore.setState({ mods: [mod1, mod2, mod3], state: [] });

    const { result } = renderHook(() => useMappedMods());
    expect(result.current.mappedMods.map((row) => row.mod)).toEqual([
      mod1,
      mod2,
      mod3,
    ]);

    // Reorder the way the table does on drag & drop / Alt+Arrow:
    const reordered = [
      result.current.mappedMods[2],
      result.current.mappedMods[0],
      result.current.mappedMods[1],
    ];
    act(() => {
      result.current.setMappedMods(reordered);
    });

    const stored = useModsStore.getState().mods;
    // Same order, same object identities (no churn for untouched rows):
    expect(stored).toEqual([mod3, mod1, mod2]);
    expect(stored[0]).toBe(mod3);
    expect(stored[1]).toBe(mod1);
    expect(stored[2]).toBe(mod2);
    // No derived row fields (displayName, author, ...) leaked into the store:
    for (const mod of stored) {
      expect(Object.keys(mod).sort()).toEqual([
        "enabled",
        "folderName",
        "key",
        "notes",
        "options",
        "title",
        "url",
        "version",
      ]);
    }
  });

  it("supports the updater form of setMappedMods", () => {
    const mod1 = createMod("mod-1", "Mod One");
    const mod2 = createMod("mod-2", "Mod Two");
    useModsStore.setState({ mods: [mod1, mod2], state: [] });

    const { result } = renderHook(() => useMappedMods());
    act(() => {
      result.current.setMappedMods((prev) => [...prev].reverse());
    });

    expect(useModsStore.getState().mods).toEqual([mod2, mod1]);
  });

  it("keeps row object identity stable across a reorder", () => {
    const mod1 = createMod("mod-1", "Mod One");
    const mod2 = createMod("mod-2", "Mod Two");
    const mod3 = createMod("mod-3", "Mod Three");
    useModsStore.setState({ mods: [mod1, mod2, mod3], state: [] });

    const { result } = renderHook(() => useMappedMods());
    const before = result.current.mappedMods;

    act(() => {
      result.current.setMappedMods([before[2], before[0], before[1]]);
    });

    const after = result.current.mappedMods;
    expect(after.map((row) => row.mod.key)).toEqual([
      "mod-3",
      "mod-1",
      "mod-2",
    ]);
    // Same row objects, just reordered — so memoized table rows skip rendering:
    expect(after[0]).toBe(before[2]);
    expect(after[1]).toBe(before[0]);
    expect(after[2]).toBe(before[1]);
  });

  it("rebuilds only the row whose mod changed", () => {
    const mod1 = createMod("mod-1", "Mod One");
    const mod2 = createMod("mod-2", "Mod Two");
    useModsStore.setState({ mods: [mod1, mod2], state: [] });

    const { result } = renderHook(() => useMappedMods());
    const before = result.current.mappedMods;

    act(() => {
      useModsStore
        .getState()
        .setMods((prev) =>
          prev.map((mod) =>
            mod.key === "mod-2" ? { ...mod, enabled: false } : mod,
          ),
        );
    });

    const after = result.current.mappedMods;
    expect(after[0]).toBe(before[0]);
    expect(after[1]).not.toBe(before[1]);
    expect(after[1].mod.enabled).toBe(false);
    expect(after[1].deploymentStatus).toBe("disabled");
  });
});
