import { Resource } from "@/views/mods/tabs/resourceList/useMappedResources";
import ResourceTable from "@/views/mods/tabs/resourceList/ResourceTable";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/services/mods", () => ({
  removeArchive: vi.fn(),
}));

const resources: Resource[] = [
  { name: "a.bsa", modName: "Mod A", fileSize: 100, exists: true },
  { name: "b.bsa", modName: "Mod B", fileSize: 200, exists: true },
];

function getBodyRows(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLTableRowElement>("tbody tr"),
  );
}

describe("ResourceTable", () => {
  it("renders one row per resource with data-row-ids from the resource name", () => {
    const { container } = render(
      <ResourceTable resources={resources} setResources={vi.fn()} />,
    );
    const rows = getBodyRows(container);

    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.getAttribute("data-row-id"))).toEqual([
      "a.bsa",
      "b.bsa",
    ]);
    expect(container).toHaveTextContent("Mod A");
    expect(container).toHaveTextContent("Mod B");
  });

  it("reorders resources with Alt+Arrow keys", () => {
    const setResources = vi.fn();
    const { container } = render(
      <ResourceTable resources={resources} setResources={setResources} />,
    );
    const rows = getBodyRows(container);

    fireEvent.keyDown(rows[0], { key: "ArrowDown", altKey: true });

    expect(setResources).toHaveBeenCalledWith([resources[1], resources[0]]);
  });
});
