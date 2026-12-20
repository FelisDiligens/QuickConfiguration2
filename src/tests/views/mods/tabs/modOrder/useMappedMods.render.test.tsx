import type {
  ManagedMod,
  ModInstallationState,
  NexusModsModInfo,
} from "@/commands/bindings";
import { DataTable, type TableColumn } from "@/components/common";
import { useModsStore } from "@/stores/mods";
import {
  ModRowData,
  useMappedMods,
} from "@/views/mods/tabs/modOrder/useMappedMods";
import { act, fireEvent, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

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

const MOD_COUNT = 150;
// ModTable has 8 columns; the render counts below are per cell:
const COLUMN_COUNT = 8;

function createColumns(
  renderCounts: Map<string, number>,
): TableColumn<ModRowData, unknown>[] {
  return Array.from({ length: COLUMN_COUNT }, (_, i) => ({
    name: `col${i}`,
    selector: (row: ModRowData) => row.displayName,
    cell: ({ row }: { row: ModRowData; value: unknown }) => {
      renderCounts.set(row.mod.key, (renderCounts.get(row.mod.key) ?? 0) + 1);
      return row.displayName;
    },
  }));
}

function totalRenders(renderCounts: Map<string, number>) {
  return [...renderCounts.values()].reduce((sum, n) => sum + n, 0);
}

describe("useMappedMods -> DataTable render behavior", () => {
  beforeEach(() => {
    mocks.modinfos.clear();
    mocks.modfiles.clear();
    useModsStore.setState({
      mods: Array.from({ length: MOD_COUNT }, (_, i) => createMod(`mod-${i}`)),
      state: [],
    });
  });

  function renderTable(renderCounts: Map<string, number>) {
    const columns = createColumns(renderCounts);

    function Probe() {
      const { mappedMods, setMappedMods } = useMappedMods();
      return (
        <DataTable
          columns={columns}
          data={mappedMods}
          dataKey={(row) => row.mod.key}
          keyboardNavigation
          rowReordering={{ values: mappedMods, setValues: setMappedMods }}
        />
      );
    }

    return render(<Probe />);
  }

  it("does not re-render any row when mods are reordered", () => {
    const renderCounts = new Map<string, number>();
    const { container } = renderTable(renderCounts);
    expect(totalRenders(renderCounts)).toBe(MOD_COUNT * COLUMN_COUNT);
    renderCounts.clear();

    // Alt+ArrowDown on the first row — the real reorder path
    // (moveRow -> setMappedMods -> setMods -> store -> mapper -> DataTable):
    const rows = container.querySelectorAll("tbody tr");
    fireEvent.keyDown(rows[0], { key: "ArrowDown", altKey: true });

    // The order in the store actually changed:
    expect(useModsStore.getState().mods[0].key).toBe("mod-1");
    expect(useModsStore.getState().mods[1].key).toBe("mod-0");
    // ...but no row re-rendered: the mapper reused every row object:
    expect(totalRenders(renderCounts)).toBe(0);
  });

  it("re-renders only the row whose mod changed on a store update", () => {
    const renderCounts = new Map<string, number>();
    renderTable(renderCounts);
    renderCounts.clear();

    act(() => {
      useModsStore
        .getState()
        .setMods((prev) =>
          prev.map((mod) =>
            mod.key === "mod-75" ? { ...mod, enabled: false } : mod,
          ),
        );
    });

    expect(totalRenders(renderCounts)).toBe(COLUMN_COUNT);
    expect(renderCounts.get("mod-75")).toBe(COLUMN_COUNT);
    expect(renderCounts.get("mod-74")).toBeUndefined();
  });
});
