import type {
  ManagedMod,
  ModInstallationState,
  NexusModsModInfo,
} from "@/commands/bindings";
import { useModsStore } from "@/stores/mods";
import ModTable from "@/views/mods/tabs/modOrder/ModTable";
import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Stable `t` identity, as react-i18next provides it for a language. A fresh
// function per render would invalidate ModTable's `columns` memo on every
// render and make the counts below meaningless:
const translate = (key: string) => key;
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: translate }),
}));

const mocks = vi.hoisted(() => ({
  modinfos: new Map<ManagedMod, NexusModsModInfo>(),
  modfiles: new Map<ManagedMod, unknown>(),
  /** Cell renders per row key (plus "dragHandle"/"enableAllHeader" for the non-row cells). */
  renderCounts: new Map<string, number>(),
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
        set({ mods: typeof mods === "function" ? mods(get().mods) : mods }),
      enableMod: () => undefined,
      disableMod: () => undefined,
      disableAllMods: () => undefined,
      selectModByKey: () => undefined,
    })),
  };
});

vi.mock("@/stores/settings", async () => {
  const { create } = await import("zustand");
  return {
    useSettingsStore: create<{
      modManager: { showNexusModsTitle: boolean };
    }>()(() => ({ modManager: { showNexusModsTitle: true } })),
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
  deleteMod: () => Promise.resolve(),
  updateMod: () => Promise.resolve(),
}));

// The cells are replaced by render-counting stubs: this test is about how
// often ModTable re-renders them, not about their content (see ModTable.test.tsx
// for the real ones).
vi.mock("@/views/mods/tabs/modOrder/table/cells", () => {
  const count = (key: string) =>
    mocks.renderCounts.set(key, (mocks.renderCounts.get(key) ?? 0) + 1);
  const cell =
    (keyOf: (props: Record<string, unknown>) => string) =>
    (props: Record<string, unknown>) => {
      count(keyOf(props));
      return null;
    };
  const byRow = cell((props) => (props.row as { mod: ManagedMod }).mod.key);
  const byMod = cell((props) => (props.mod as ManagedMod).key);
  return {
    DragHandleCell: cell(() => "dragHandle"),
    EnableAllHeaderCell: cell(() => "enableAllHeader"),
    EnableModCell: byMod,
    ModNameCell: byRow,
    VersionCell: byRow,
    StatusCell: byRow,
    RootFolderCell: byMod,
    EndorsementCell: byRow,
    ActionsCell: byRow,
  };
});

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

const MOD_COUNT = 50;

function rowRenderCounts() {
  return [...mocks.renderCounts].filter(([key]) => key.startsWith("mod-"));
}

function totalRowRenders() {
  return rowRenderCounts().reduce((sum, [, count]) => sum + count, 0);
}

function getBodyRows(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLTableRowElement>("tbody tr"),
  );
}

describe("ModTable render scope", () => {
  beforeEach(() => {
    mocks.modinfos.clear();
    mocks.modfiles.clear();
    mocks.renderCounts.clear();
    useModsStore.setState({
      mods: Array.from({ length: MOD_COUNT }, (_, i) => createMod(`mod-${i}`)),
      state: [],
      selectedModKey: undefined,
    });
  });

  it("re-renders only the row whose mod changed", () => {
    render(<ModTable />);
    expect(rowRenderCounts()).toHaveLength(MOD_COUNT);
    mocks.renderCounts.clear();

    act(() => {
      useModsStore
        .getState()
        .setMods((prev) =>
          prev.map((mod) =>
            mod.key === "mod-25" ? { ...mod, enabled: false } : mod,
          ),
        );
    });

    // Toggling a mod must not invalidate the columns, which would re-render
    // every row. (That the "enable all" checkbox still updates is covered by
    // ModTable.test.tsx, which renders the real header cell.)
    expect(rowRenderCounts().map(([key]) => key)).toEqual(["mod-25"]);
  });

  it("re-renders only the affected rows on a selection change", () => {
    render(<ModTable />);
    mocks.renderCounts.clear();

    act(() => {
      useModsStore.setState({ selectedModKey: "mod-42" });
    });

    // `getRowProps` is rebuilt (it depends on `selectedModKey`), but only the
    // row whose props actually changed re-renders:
    expect(rowRenderCounts().map(([key]) => key)).toEqual(["mod-42"]);
  });

  it("does not re-render any row when mods are reordered", () => {
    const { container } = render(<ModTable />);
    mocks.renderCounts.clear();

    // The real reorder path: Alt+ArrowDown -> moveRow -> setMappedMods ->
    // store -> mapper -> DataTable.
    act(() => {
      getBodyRows(container)[0].dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowDown",
          altKey: true,
          bubbles: true,
        }),
      );
    });

    expect(useModsStore.getState().mods[0].key).toBe("mod-1");
    expect(useModsStore.getState().mods[1].key).toBe("mod-0");
    expect(totalRowRenders()).toBe(0);
  });
});
