import { DataTable, type TableColumn } from "@/components/common";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

interface Row {
  id: string;
  name: string;
  size: number;
}

const data: Row[] = [
  { id: "a", name: "Alpha", size: 3 },
  { id: "b", name: "Beta", size: 1 },
  { id: "c", name: "Gamma", size: 2 },
];

const columns: TableColumn<Row, unknown>[] = [
  {
    name: "name",
    selector: (row) => row.name,
    filterable: true,
    sortable: true,
    grow: 1,
  },
  { name: "size", selector: (row) => row.size, align: "center" },
];

function getBodyRows(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLTableRowElement>("tbody tr"),
  );
}

function getRowTexts(container: HTMLElement) {
  return getBodyRows(container).map((row) => row.textContent);
}

describe("<DataTable />", () => {
  it("renders headers and all rows with data-row-id from dataKey", () => {
    const { container } = render(
      <DataTable columns={columns} data={data} dataKey="id" />,
    );
    expect(
      screen.getByRole("columnheader", { name: /name/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: /size/i }),
    ).toBeInTheDocument();
    expect(getRowTexts(container)).toEqual(["Alpha3", "Beta1", "Gamma2"]);
    expect(getBodyRows(container).map((row) => row.dataset.rowId)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("applies getRowProps to the rows", () => {
    const { container } = render(
      <DataTable
        columns={columns}
        data={data}
        dataKey="id"
        getRowProps={(row) => ({
          className: row.id === "b" ? "selected" : undefined,
          "aria-selected": row.id === "b",
        })}
      />,
    );
    const rows = getBodyRows(container);
    expect(rows[1]).toHaveClass("selected");
    expect(rows[1]).toHaveAttribute("aria-selected", "true");
    expect(rows[0]).not.toHaveClass("selected");
  });

  it("filters rows via the filter prop on filterable columns only", () => {
    const { container } = render(
      <DataTable columns={columns} data={data} dataKey="id" filter="alp" />,
    );
    expect(getRowTexts(container)).toEqual(["Alpha3"]);
  });

  it("sorts rows when a sortable header is clicked", () => {
    const { container } = render(
      <DataTable columns={columns} data={data} dataKey="id" />,
    );
    const nameHeader = screen.getByRole("button", { name: /name/i });
    fireEvent.click(nameHeader);
    expect(getRowTexts(container)).toEqual(["Alpha3", "Beta1", "Gamma2"]);
    fireEvent.click(nameHeader);
    expect(getRowTexts(container)).toEqual(["Gamma2", "Beta1", "Alpha3"]);
    fireEvent.click(nameHeader);
    expect(getRowTexts(container)).toEqual(["Alpha3", "Beta1", "Gamma2"]);
  });

  it("does not reorder when the selector returns objects (built-in sort fns stringify values)", () => {
    const { container } = render(
      <DataTable
        columns={[
          {
            name: "meta",
            selector: (row) => ({ text: row.name }),
            sortable: true,
          },
        ]}
        data={data}
        dataKey="id"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /meta/i }));
    expect(getBodyRows(container).map((row) => row.dataset.rowId)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("sorts by sortValue with numeric comparison when provided", () => {
    const { container } = render(
      <DataTable
        columns={[
          {
            name: "size",
            selector: (row) => `${row.size} MB`,
            sortValue: (row) => row.size,
            sortable: true,
          },
        ]}
        data={data}
        dataKey="id"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /size/i }));
    expect(getBodyRows(container).map((row) => row.dataset.rowId)).toEqual([
      "b",
      "c",
      "a",
    ]);
  });

  it("supports custom cell renderers", () => {
    const { container } = render(
      <DataTable
        columns={[
          {
            name: "name",
            selector: (row) => row.name,
            cell: ({ row }) => <b data-testid={`cell-${row.id}`}>{row.name}</b>,
          },
        ]}
        data={data}
        dataKey="id"
      />,
    );
    expect(screen.getByTestId("cell-b")).toHaveTextContent("Beta");
    expect(getRowTexts(container)).toEqual(["Alpha", "Beta", "Gamma"]);
  });

  describe("keyboard navigation", () => {
    it("moves focus with arrow keys and activates/deletes rows", () => {
      const onRowActivate = vi.fn();
      const onRowDelete = vi.fn();
      const { container } = render(
        <DataTable
          columns={columns}
          data={data}
          dataKey="id"
          keyboardNavigation
          onRowActivate={onRowActivate}
          onRowDelete={onRowDelete}
        />,
      );
      const rows = getBodyRows(container);
      expect(rows[0]).toHaveAttribute("tabindex", "0");
      expect(rows[1]).toHaveAttribute("tabindex", "-1");

      fireEvent.keyDown(rows[0], { key: "ArrowDown" });
      expect(document.activeElement).toBe(rows[1]);
      expect(rows[1]).toHaveAttribute("tabindex", "0");

      fireEvent.keyDown(rows[1], { key: "End" });
      expect(document.activeElement).toBe(rows[2]);

      fireEvent.keyDown(rows[2], { key: "Home" });
      expect(document.activeElement).toBe(rows[0]);

      fireEvent.keyDown(rows[0], { key: "Enter" });
      expect(onRowActivate).toHaveBeenCalledWith(data[0]);

      fireEvent.keyDown(rows[0], { key: "Delete" });
      expect(onRowDelete).toHaveBeenCalledWith(data[0]);
    });

    it("reorders rows with Alt+Arrow keys and announces the move", () => {
      const setValues = vi.fn();
      const { container } = render(
        <DataTable
          columns={columns}
          data={data}
          dataKey="id"
          keyboardNavigation
          rowReordering={{ values: data, setValues }}
        />,
      );
      const rows = getBodyRows(container);
      fireEvent.keyDown(rows[0], { key: "ArrowDown", altKey: true });
      expect(setValues).toHaveBeenCalledWith([data[1], data[0], data[2]]);
      const liveRegion = container.querySelector("[aria-live]");
      expect(liveRegion).toHaveTextContent("common.dataTable.aria.rowMoved");
    });

    it("does not reorder while a filter is set", () => {
      const setValues = vi.fn();
      const { container } = render(
        <DataTable
          columns={columns}
          data={data}
          dataKey="id"
          filter="a"
          keyboardNavigation
          rowReordering={{ values: data, setValues }}
        />,
      );
      const rows = getBodyRows(container);
      fireEvent.keyDown(rows[0], { key: "ArrowDown", altKey: true });
      expect(setValues).not.toHaveBeenCalled();
    });

    it("does not reorder while a column sorting is applied", () => {
      const setValues = vi.fn();
      const { container } = render(
        <DataTable
          columns={columns}
          data={data}
          dataKey="id"
          keyboardNavigation
          rowReordering={{ values: data, setValues }}
        />,
      );
      fireEvent.click(screen.getByRole("button", { name: /name/i }));
      const rows = getBodyRows(container);
      fireEvent.keyDown(rows[0], { key: "ArrowDown", altKey: true });
      expect(setValues).not.toHaveBeenCalled();
    });
  });

  it("renders custom header content", () => {
    const customHeaderLabel = "Custom";
    render(
      <DataTable
        columns={[
          {
            name: "name",
            selector: (row) => row.name,
            header: (
              <span data-testid="custom-header">{customHeaderLabel}</span>
            ),
          },
        ]}
        data={data}
        dataKey="id"
      />,
    );
    const header = screen.getByTestId("custom-header");
    expect(
      within(header.closest("th") as HTMLElement).getByText(customHeaderLabel),
    ).toBeInTheDocument();
  });
});
