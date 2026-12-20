import { commands } from "@/commands/bindings";
import MyThemeProvider from "@/components/MyThemeProvider";
import {
  resourceListStoreSync,
  useResourceListStore,
} from "@/stores/resourceList";
import { useSettingsStore } from "@/stores/settings";
import { useToastsStore } from "@/stores/toasts";
import SettingsTab from "@/views/mods/tabs/settings/SettingsTab";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  Trans: () => null,
}));

vi.mock("@/hooks/nxm", () => ({
  useNxmRegistration: () => ({
    isRegistered: false,
    isPending: false,
    error: null,
    register: vi.fn(),
    unregister: vi.fn(),
  }),
}));

const mocks = vi.hoisted(() => ({
  profile: {
    iniPath: "/ini/a",
    iniPrefix: "Fallout76",
    modsPath: "/mods/a",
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

vi.mock("@/stores/settings", async () => {
  const { create } = await import("zustand");
  return {
    // A real store, since the component both selects from it and changes it:
    useSettingsStore: create<
      Record<string, unknown> & {
        setModManagerSettings: (
          update: (
            settings: Record<string, unknown>,
          ) => Record<string, unknown>,
        ) => void;
      }
    >()((set, get) => ({
      theme: "light",
      useGameCursor: false,
      bypassIniReadonly: true,
      modManager: {
        resourceList: "sResourceArchive2List",
        copyMethod: "hardlink",
        resourceInsertionPosition: "append",
        keepConfigFiles: true,
        compareFiles: "auto",
        downloadPath: "",
        showNexusModsTitle: true,
        preferredCdnSelection: null,
      },
      setModManagerSettings: (update) =>
        set({ modManager: update(get().modManager as never) }),
    })),
  };
});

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
      resourcelistSwitchIniKeys: vi.fn(),
      iniSave: vi.fn(),
      isDirectory: vi.fn(),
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
      theme: vi.fn().mockResolvedValue("light"),
    }),
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.profile.iniPath = "/ini/a";
  mocks.profile.iniPrefix = "Fallout76";
  useSettingsStore.setState({
    bypassIniReadonly: true,
    modManager: {
      ...useSettingsStore.getState().modManager,
      resourceList: "sResourceArchive2List",
    },
  });
});

/**
 * Renders the tab in the theme provider its shared rows need.
 */
function renderTab() {
  render(
    <MyThemeProvider>
      <SettingsTab />
    </MyThemeProvider>,
  );
}

/** Clicks the radio button of a resource list ini key option. */
function clickIniKeyOption(id: string) {
  const input = document.getElementById(id);
  if (!input) throw new Error(`Radio button '${id}' not found`);
  fireEvent.click(input);
}

/** Reads whether the radio button of a resource list ini key option is checked. */
function readRadio(id: string) {
  const input = document.getElementById(id);
  if (!(input instanceof HTMLInputElement))
    throw new Error(`Radio button '${id}' not found`);
  return input.checked;
}

describe("<SettingsTab>", () => {
  it("saves the resource list when the ini key is switched", async () => {
    // The tab is only reachable once the resource list was loaded:
    vi.mocked(commands.resourcelistLoadFromIni).mockResolvedValueOnce([
      "A.ba2",
    ]);
    await resourceListStoreSync.load();
    // Any later load (the reload after the switch) reads the new key:
    vi.mocked(commands.resourcelistLoadFromIni).mockResolvedValue([
      "B.ba2",
      "A.ba2",
    ]);
    // The list under the new key also has an entry, which must be merged in:
    vi.mocked(commands.resourcelistSwitchIniKeys).mockResolvedValueOnce([
      "B.ba2",
      "A.ba2",
    ]);
    renderTab();

    clickIniKeyOption("sResourceIndexFileList");

    // 1. The switch moves the list to the new key in the cached ini:
    await waitFor(() =>
      expect(commands.resourcelistSwitchIniKeys).toHaveBeenCalledWith(
        ["A.ba2"],
        "Custom",
        "Archive",
        "sResourceArchive2List",
        "sResourceIndexFileList",
      ),
    );
    // 2. Writing the cached ini to disk is what persists the switch. It must be the only
    //    ini write: the store's own (debounced) save has to be cancelled, otherwise it would
    //    write the list back under the old key:
    await waitFor(() =>
      expect(commands.iniSave).toHaveBeenCalledWith(
        "/ini/a",
        "Fallout76",
        true,
      ),
    );
    expect(commands.iniSave).toHaveBeenCalledTimes(1);
    expect(commands.resourcelistSaveToIni).not.toHaveBeenCalled();
    expect(commands.resourcelistSaveToTextFile).not.toHaveBeenCalled();
    // 3. The merged list is what the user sees:
    expect(useResourceListStore.getState().resources).toEqual([
      "B.ba2",
      "A.ba2",
    ]);
    // 4. The new key is stored and the list is marked for reloading from it:
    expect(useSettingsStore.getState().modManager.resourceList).toBe(
      "sResourceIndexFileList",
    );
    expect(resourceListStoreSync.getLoadState().hasLoaded).toBe(false);
  });

  it("keeps the current ini key and reports the failure when saving fails", async () => {
    vi.mocked(commands.resourcelistLoadFromIni).mockResolvedValueOnce([
      "A.ba2",
    ]);
    await resourceListStoreSync.load();
    // The key switch itself succeeds, but writing the ini file to disk doesn't:
    vi.mocked(commands.resourcelistSwitchIniKeys).mockResolvedValueOnce([
      "A.ba2",
    ]);
    vi.mocked(commands.iniSave).mockRejectedValueOnce(new Error("disk full"));
    renderTab();

    clickIniKeyOption("sResourceIndexFileList");

    await waitFor(() => expect(commands.iniSave).toHaveBeenCalled());
    // The user gets told why the radio button snapped back:
    await waitFor(() =>
      expect(
        useToastsStore
          .getState()
          .toasts.some(
            (toast) => toast.key == "mods-resource-list-switch-failed",
          ),
      ).toBe(true),
    );
    // The key stays as it was, so the list isn't reloaded from a key that was never saved:
    expect(useSettingsStore.getState().modManager.resourceList).toBe(
      "sResourceArchive2List",
    );
    expect(resourceListStoreSync.getLoadState().hasLoaded).toBe(true);
    // ...and the radio buttons still show the old key:
    expect(readRadio("sResourceArchive2List")).toBe(true);
    expect(readRadio("sResourceIndexFileList")).toBe(false);
  });
});
