import type {
  ManagedMod,
  ModInstallationState,
  NexusModsModInfo,
} from "@/commands/bindings";
import { useModsStore } from "@/stores/mods";
import ModTable from "@/views/mods/tabs/modOrder/ModTable";
import { act, fireEvent, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const mocks = vi.hoisted(() => ({
  enableMod: vi.fn(),
  disableMod: vi.fn(),
  disableAllMods: vi.fn(),
  selectModByKey: vi.fn(),
  deleteMod: vi.fn(),
  updateMod: vi.fn(),
  modinfos: new Map<ManagedMod, NexusModsModInfo>(),
  modfiles: new Map<ManagedMod, unknown>(),
}));

vi.mock("@/stores/mods", async () => {
  const { create } = await import("zustand");
  return {
    useModsStore: create<{
      mods: ManagedMod[];
      state: ModInstallationState[];
      selectedModKey: string | undefined;
      setMods: (
        mods: ManagedMod[] | ((prev: ManagedMod[]) => ManagedMod[]),
      ) => void;
      enableMod: (key: string) => void;
      disableMod: (key: string) => void;
      disableAllMods: () => void;
      selectModByKey: (key: string) => void;
    }>()((set, get) => ({
      mods: [],
      state: [],
      selectedModKey: undefined,
      setMods: (mods) =>
        set({
          mods: typeof mods === "function" ? mods(get().mods) : mods,
        }),
      enableMod: mocks.enableMod,
      disableMod: mocks.disableMod,
      disableAllMods: mocks.disableAllMods,
      selectModByKey: mocks.selectModByKey,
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

vi.mock("@/hooks/nexusmods/useModinfos", () => ({
  default: () => ({
    modinfos: mocks.modinfos,
    modfiles: mocks.modfiles,
    error: undefined,
    isPending: false,
  }),
}));

vi.mock("@/services/mods", () => ({
  deleteMod: mocks.deleteMod,
  updateMod: mocks.updateMod,
}));

function createMod(key: string): ManagedMod {
  return {
    key,
    title: `Mod ${key}`,
    folderName: `folder-${key}`,
    version: "1.0",
    url: "",
    notes: "",
    enabled: true,
    options: { rootFolder: "" },
  };
}

function getBodyRows(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLTableRowElement>("tbody tr"),
  );
}

describe("ModTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.modinfos.clear();
    mocks.modfiles.clear();
    useModsStore.setState({
      mods: [createMod("mod-a"), createMod("mod-b"), createMod("mod-c")],
      state: [],
      selectedModKey: undefined,
    });
  });

  it("renders one row per mod with unique data-row-ids and a roving tabIndex", () => {
    const { container } = render(<ModTable />);
    const rows = getBodyRows(container);

    expect(rows).toHaveLength(3);
    const ids = rows.map((row) => row.getAttribute("data-row-id"));
    expect(ids).toEqual(["mod-a", "mod-b", "mod-c"]);
    expect(new Set(ids).size).toBe(3);
    // Roving tabIndex: only the active row is tabbable:
    expect(rows.map((row) => row.tabIndex)).toEqual([0, -1, -1]);
  });

  it("moves focus to the next row with ArrowDown", () => {
    const { container } = render(<ModTable />);
    const rows = getBodyRows(container);

    fireEvent.keyDown(rows[0], { key: "ArrowDown" });

    expect(document.activeElement).toBe(rows[1]);
    expect(rows.map((row) => row.tabIndex)).toEqual([-1, 0, -1]);
  });

  it("selects the mod when a row is activated with Enter", () => {
    const { container } = render(<ModTable />);
    const rows = getBodyRows(container);

    fireEvent.keyDown(rows[1], { key: "Enter" });

    expect(mocks.selectModByKey).toHaveBeenCalledWith("mod-b");
  });

  it("reflects the enabled mods in the enable-all header checkbox", () => {
    const { container } = render(<ModTable />);
    // Re-queried on every assertion: React replaces the header cell's input
    // when the header re-renders, so a captured node would go stale.
    const headerCheckbox = () =>
      container.querySelector<HTMLInputElement>("thead input[type=checkbox]");
    expect(headerCheckbox()?.checked).toBe(true);

    // The header cell subscribes to the count itself (it is not part of the
    // columns memo), so disabling every mod unchecks it:
    act(() => {
      useModsStore.setState({
        mods: useModsStore
          .getState()
          .mods.map((mod) => ({ ...mod, enabled: false })),
      });
    });

    expect(headerCheckbox()?.checked).toBe(false);
  });

  it("enables all mods via the enable-all header checkbox", () => {
    act(() => {
      useModsStore.setState({
        mods: useModsStore
          .getState()
          .mods.map((mod) => ({ ...mod, enabled: false })),
      });
    });
    const { container } = render(<ModTable />);
    const headerCheckbox = container.querySelector<HTMLInputElement>(
      "thead input[type=checkbox]",
    );
    expect(headerCheckbox).not.toBeNull();

    if (headerCheckbox) fireEvent.click(headerCheckbox);

    expect(mocks.enableMod).toHaveBeenCalledWith("mod-a");
    expect(mocks.enableMod).toHaveBeenCalledWith("mod-b");
    expect(mocks.enableMod).toHaveBeenCalledWith("mod-c");
  });
});
