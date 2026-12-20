import { commands } from "@/commands/bindings";
import {
  resourceListStoreSync,
  useResourceListStore,
} from "@/stores/resourceList";
import { vi } from "vitest";

const mocks = vi.hoisted(() => ({
  profile: {
    iniPath: "/ini/a",
    iniPrefix: "Fallout76",
    modsPath: "/mods/a",
  },
  settings: {
    resourceList: "sResourceArchive2List",
    bypassIniReadonly: true,
  },
}));

vi.mock("@/stores/profiles", () => ({
  useProfilesStore: {
    getState: () => ({
      getIniPath: () => mocks.profile.iniPath,
      getIniPrefix: () => mocks.profile.iniPrefix,
      getModsPath: () => mocks.profile.modsPath,
    }),
    subscribe: vi.fn(),
  },
}));

vi.mock("@/stores/settings", () => ({
  useSettingsStore: {
    getState: () => ({
      modManager: { resourceList: mocks.settings.resourceList },
      bypassIniReadonly: mocks.settings.bypassIniReadonly,
    }),
    subscribe: vi.fn(),
  },
}));

vi.mock("i18next", () => ({
  // Return the key so the assertions can tell the error messages apart:
  t: (key: string) => key,
}));

vi.unmock("@/commands/bindings");
vi.mock(import("@/commands/bindings"), async (importOriginal) => {
  const originalModule = await importOriginal();
  return {
    ...originalModule,
    commands: {
      ...originalModule.commands,
      resourcelistLoadFromIni: vi.fn(),
      resourcelistSaveToIni: vi.fn(),
      resourcelistSaveToTextFile: vi.fn(),
      iniSave: vi.fn(),
    },
  };
});

vi.unmock("@tauri-apps/api/webviewWindow");
vi.mock(import("@tauri-apps/api/webviewWindow"), async (importOriginal) => {
  const originalModule = await importOriginal();
  return {
    ...originalModule,
    getCurrentWebviewWindow: vi.fn().mockReturnValue({
      label: "test",
      listen: vi.fn().mockResolvedValue(vi.fn()),
      onCloseRequested: vi.fn().mockResolvedValue(vi.fn()),
    }),
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.profile.iniPath = "/ini/a";
  mocks.profile.iniPrefix = "Fallout76";
  mocks.profile.modsPath = "/mods/a";
  mocks.settings.resourceList = "sResourceArchive2List";
});

/**
 * Loads the resource list for the profile currently configured in `mocks.profile`.
 */
async function loadFromIni(resources: string[]) {
  vi.mocked(commands.resourcelistLoadFromIni).mockResolvedValueOnce(resources);
  await resourceListStoreSync.load();
}

describe("resourceListStoreSync", () => {
  it("should load the list of the selected profile and save it back to that ini", async () => {
    await loadFromIni(["A.ba2"]);

    expect(useResourceListStore.getState().resources).toEqual(["A.ba2"]);
    expect(commands.resourcelistLoadFromIni).toHaveBeenCalledWith(
      "Custom",
      "Archive",
      "sResourceArchive2List",
    );

    useResourceListStore.getState().addResource("B.ba2");
    await resourceListStoreSync.flushSave();

    expect(commands.resourcelistSaveToIni).toHaveBeenCalledWith(
      ["A.ba2", "B.ba2"],
      "Custom",
      "Archive",
      "sResourceArchive2List",
    );
    expect(commands.resourcelistSaveToTextFile).toHaveBeenCalledWith(
      ["A.ba2", "B.ba2"],
      "/mods/a",
    );
    expect(commands.iniSave).toHaveBeenCalledWith("/ini/a", "Fallout76", true);
  });

  it("should reload the list of the new profile after being invalidated", async () => {
    await loadFromIni(["A.ba2"]);

    // The user switched profiles, so the store's contents became out of date:
    mocks.profile.iniPath = "/ini/b";
    resourceListStoreSync.invalidate();
    expect(resourceListStoreSync.getLoadState().hasLoaded).toBe(false);

    // Changes made in that window must not be persisted anywhere:
    useResourceListStore.getState().addResource("C.ba2");
    await resourceListStoreSync.flushSave();
    expect(commands.resourcelistSaveToIni).not.toHaveBeenCalled();

    // The boundary reloads once the new profile's ini has been loaded:
    await loadFromIni(["B.ba2"]);
    expect(useResourceListStore.getState().resources).toEqual(["B.ba2"]);
  });

  it("should still save pending changes to the ini they were made for", async () => {
    await loadFromIni(["A.ba2"]);

    // Edited, but the debounced save hasn't run yet when the user switches profiles:
    useResourceListStore.getState().addResource("B.ba2");
    mocks.profile.iniPath = "/ini/b";
    resourceListStoreSync.invalidate();
    await resourceListStoreSync.flushSave();

    expect(commands.resourcelistSaveToIni).toHaveBeenCalledWith(
      ["A.ba2", "B.ba2"],
      "Custom",
      "Archive",
      "sResourceArchive2List",
    );
    expect(commands.iniSave).toHaveBeenCalledWith("/ini/a", "Fallout76", true);
    expect(resourceListStoreSync.getSaveState().error).toBeNull();
  });

  it("should refuse to save a list that was loaded for a different profile", async () => {
    await loadFromIni(["A.ba2"]);

    // Mismatch without an invalidation, e.g. because a future code path reorders the loads:
    mocks.profile.iniPath = "/ini/b";
    useResourceListStore.getState().addResource("C.ba2");
    await resourceListStoreSync.flushSave();

    expect(commands.resourcelistSaveToIni).not.toHaveBeenCalled();
    expect(commands.iniSave).not.toHaveBeenCalled();
    expect(String(resourceListStoreSync.getSaveState().error)).toContain(
      "staleResourceList",
    );
  });
});
