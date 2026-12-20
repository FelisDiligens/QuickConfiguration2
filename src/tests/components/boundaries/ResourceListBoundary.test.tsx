import { commands } from "@/commands/bindings";
import { ResourceListBoundary } from "@/components/boundaries";
import MyThemeProvider from "@/components/MyThemeProvider";
import {
  resourceListStoreSync,
  useResourceListStore,
} from "@/stores/resourceList";
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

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

vi.mock("@/stores/settings", async () => {
  const { create } = await import("zustand");
  return {
    // Needs to be a real store, since `MyThemeProvider` selects from it with a hook:
    useSettingsStore: create(() => ({
      theme: "light",
      useGameCursor: false,
      modManager: { resourceList: mocks.settings.resourceList },
      bypassIniReadonly: mocks.settings.bypassIniReadonly,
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
      theme: vi.fn().mockResolvedValue("light"),
    }),
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  // Reset the module-level hydration state the store keeps between tests:
  resourceListStoreSync.invalidate();
});

/** Text of the children, kept in a variable because JSX literals would trip the i18n lint rule. */
const CONTENT = "resource list content";

/** Renders the boundary inside the theme provider the shared page components need. */
function renderBoundary() {
  render(
    <MyThemeProvider>
      <ResourceListBoundary title="Mods">
        <div>{CONTENT}</div>
      </ResourceListBoundary>
    </MyThemeProvider>,
  );
}

describe("<ResourceListBoundary>", () => {
  it("loads the list on mount and renders its children afterwards", async () => {
    vi.mocked(commands.resourcelistLoadFromIni).mockResolvedValueOnce([
      "A.ba2",
    ]);

    renderBoundary();

    expect(await screen.findByText(CONTENT)).toBeInTheDocument();
    expect(commands.resourcelistLoadFromIni).toHaveBeenCalledTimes(1);
    expect(useResourceListStore.getState().resources).toEqual(["A.ba2"]);
  });

  it("reloads the list after the store was invalidated, e.g. by a profile switch", async () => {
    vi.mocked(commands.resourcelistLoadFromIni).mockResolvedValueOnce([
      "A.ba2",
    ]);
    renderBoundary();
    await screen.findByText(CONTENT);
    expect(useResourceListStore.getState().resources).toEqual(["A.ba2"]);

    // The user switched profiles: the paths change and the store is invalidated while the
    // page that owns it isn't rendering its content anymore:
    mocks.profile.iniPath = "/ini/b";
    act(() => resourceListStoreSync.invalidate());
    expect(screen.queryByText(CONTENT)).not.toBeInTheDocument();

    // Once the new profile's ini is loaded (by the parent boundary), the list is re-read:
    vi.mocked(commands.resourcelistLoadFromIni).mockResolvedValueOnce([
      "B.ba2",
    ]);
    expect(await screen.findByText(CONTENT)).toBeInTheDocument();
    expect(commands.resourcelistLoadFromIni).toHaveBeenCalledTimes(2);
    expect(useResourceListStore.getState().resources).toEqual(["B.ba2"]);
  });
});
