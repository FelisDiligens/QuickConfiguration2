import {
  DataTable,
  type DataTableHandle,
  type TableColumn,
} from "@/components/common";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { createRef } from "react";
import { vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

interface Row {
  id: string;
  name: string;
  size: number;
}

const rowKey = (row: Row) => row.id;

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
    grow: true,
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
      <DataTable columns={columns} data={data} dataKey={rowKey} />,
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
        dataKey={rowKey}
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
      <DataTable columns={columns} data={data} dataKey={rowKey} filter="alp" />,
    );
    expect(getRowTexts(container)).toEqual(["Alpha3"]);
  });

  it("sorts rows when a sortable header is clicked", () => {
    const { container } = render(
      <DataTable columns={columns} data={data} dataKey={rowKey} />,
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
        dataKey={rowKey}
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
        dataKey={rowKey}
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
        dataKey={rowKey}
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
          dataKey={rowKey}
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
          dataKey={rowKey}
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
          dataKey={rowKey}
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
          dataKey={rowKey}
          keyboardNavigation
          rowReordering={{ values: data, setValues }}
        />,
      );
      fireEvent.click(screen.getByRole("button", { name: /name/i }));
      const rows = getBodyRows(container);
      fireEvent.keyDown(rows[0], { key: "ArrowDown", altKey: true });
      expect(setValues).not.toHaveBeenCalled();
    });

    it("does not reorder when Alt+Arrow originates from a nested control", () => {
      const setValues = vi.fn();
      render(
        <DataTable
          columns={[
            { name: "name", selector: (row) => row.name },
            {
              name: "actions",
              selector: () => "",
              cell: () => <button type="button">ACT</button>,
            },
          ]}
          data={data}
          dataKey={rowKey}
          keyboardNavigation
          rowReordering={{ values: data, setValues }}
        />,
      );
      const button = screen.getAllByRole("button", { name: "ACT" })[0];
      button.focus();
      expect(
        fireEvent.keyDown(button, { key: "ArrowDown", altKey: true }),
      ).toBe(true);
      expect(setValues).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(button);
    });

    it("lets nested controls handle their own keys", () => {
      const onRowActivate = vi.fn();
      const onRowDelete = vi.fn();
      const { container } = render(
        <DataTable
          columns={[
            { name: "name", selector: (row) => row.name },
            {
              name: "actions",
              selector: () => "",
              cell: () => (
                <>
                  <button type="button">DELETE</button>
                  <input type="checkbox" />
                </>
              ),
            },
          ]}
          data={data}
          dataKey={rowKey}
          keyboardNavigation
          onRowActivate={onRowActivate}
          onRowDelete={onRowDelete}
        />,
      );
      const button = screen.getAllByRole("button", { name: "DELETE" })[0];
      const checkbox = container.querySelectorAll<HTMLInputElement>(
        "input[type=checkbox]",
      )[0];

      // fireEvent returns false when the event's default was prevented:
      expect(fireEvent.keyDown(button, { key: "Enter" })).toBe(true);
      expect(fireEvent.keyDown(button, { key: " " })).toBe(true);
      expect(fireEvent.keyDown(checkbox, { key: " " })).toBe(true);
      expect(fireEvent.keyDown(checkbox, { key: "Delete" })).toBe(true);
      expect(fireEvent.keyDown(checkbox, { key: "Backspace" })).toBe(true);
      expect(onRowActivate).not.toHaveBeenCalled();
      expect(onRowDelete).not.toHaveBeenCalled();

      // Arrow keys and Home/End are left to nested controls as well:
      button.focus();
      expect(fireEvent.keyDown(button, { key: "ArrowDown" })).toBe(true);
      expect(fireEvent.keyDown(button, { key: "ArrowUp" })).toBe(true);
      expect(fireEvent.keyDown(button, { key: "Home" })).toBe(true);
      expect(fireEvent.keyDown(button, { key: "End" })).toBe(true);
      expect(document.activeElement).toBe(button);
      expect(onRowActivate).not.toHaveBeenCalled();
      expect(onRowDelete).not.toHaveBeenCalled();

      // The row itself and non-interactive descendants (e.g. a plain <td>)
      // are still shortcut targets:
      const cell = getBodyRows(container)[0].querySelector("td");
      expect(cell).not.toBeNull();
      fireEvent.keyDown(cell as HTMLElement, { key: "Enter" });
      expect(onRowActivate).toHaveBeenCalledWith(data[0]);
      fireEvent.keyDown(cell as HTMLElement, { key: "Delete" });
      expect(onRowDelete).toHaveBeenCalledWith(data[0]);
    });

    it("moves focus to the next row with Tab and back to the row with Shift+Tab", () => {
      const { container } = render(
        <DataTable
          columns={[
            { name: "name", selector: (row) => row.name },
            {
              name: "actions",
              selector: () => "",
              cell: () => <button type="button">ACT</button>,
            },
          ]}
          data={data}
          dataKey={rowKey}
          keyboardNavigation
        />,
      );
      const rows = getBodyRows(container);
      const button0 = within(rows[0]).getByRole("button", { name: "ACT" });
      button0.focus();
      // Tab from the last focusable of a row moves to the next row:
      fireEvent.keyDown(button0, { key: "Tab" });
      expect(document.activeElement).toBe(rows[1]);
      // Shift+Tab from the first focusable of a row moves back to the row:
      const button1 = within(rows[1]).getByRole("button", { name: "ACT" });
      button1.focus();
      fireEvent.keyDown(button1, { key: "Tab", shiftKey: true });
      expect(document.activeElement).toBe(rows[1]);
    });
  });

  it("exposes the currently filtered rows via the ref handle", () => {
    const ref = createRef<DataTableHandle<Row>>();
    const { rerender } = render(
      <DataTable ref={ref} columns={columns} data={data} dataKey={rowKey} />,
    );
    expect(ref.current?.getFilteredRows()).toEqual(data);

    rerender(
      <DataTable
        ref={ref}
        columns={columns}
        data={data}
        dataKey={rowKey}
        filter="alp"
      />,
    );
    expect(ref.current?.getFilteredRows()).toEqual([data[0]]);
  });

  describe("row memoization", () => {
    const manyData: Row[] = Array.from({ length: 50 }, (_, i) => ({
      id: `r${i}`,
      name: `Alpha ${i}`,
      size: i,
    }));

    function countingColumns(renderCounts: Map<string, number>) {
      return [
        {
          name: "name",
          selector: (row: Row) => row.name,
          filterable: true,
          cell: ({ row }: { row: Row; value: unknown }) => {
            renderCounts.set(row.id, (renderCounts.get(row.id) ?? 0) + 1);
            return <span>{row.name}</span>;
          },
        },
      ] satisfies TableColumn<Row, unknown>[];
    }

    function totalRenders(renderCounts: Map<string, number>) {
      return [...renderCounts.values()].reduce((sum, n) => sum + n, 0);
    }

    it("does not re-render rows on a filter change that keeps them visible", () => {
      const renderCounts = new Map<string, number>();
      const cols = countingColumns(renderCounts);
      const { rerender, container } = render(
        <DataTable columns={cols} data={manyData} dataKey={rowKey} />,
      );
      expect(totalRenders(renderCounts)).toBe(50);

      // Filter matching all rows, then clearing it: surviving rows keep
      // their identity and must not re-render.
      rerender(
        <DataTable
          columns={cols}
          data={manyData}
          dataKey={rowKey}
          filter="a"
        />,
      );
      expect(getBodyRows(container)).toHaveLength(50);
      expect(totalRenders(renderCounts)).toBe(50);

      rerender(
        <DataTable columns={cols} data={manyData} dataKey={rowKey} filter="" />,
      );
      expect(getBodyRows(container)).toHaveLength(50);
      expect(totalRenders(renderCounts)).toBe(50);
    });

    it("does not re-render rows on an unrelated prop change", () => {
      const renderCounts = new Map<string, number>();
      const cols = countingColumns(renderCounts);
      const { rerender } = render(
        <DataTable columns={cols} data={manyData} dataKey={rowKey} />,
      );
      expect(totalRenders(renderCounts)).toBe(50);

      rerender(
        <DataTable
          columns={cols}
          data={manyData}
          dataKey={rowKey}
          tableProps={{ "aria-label": "mods" }}
        />,
      );
      expect(totalRenders(renderCounts)).toBe(50);
    });

    it("re-renders only the row whose data changed when the data array is rebuilt", () => {
      const renderCounts = new Map<string, number>();
      const cols = countingColumns(renderCounts);
      const { rerender } = render(
        <DataTable columns={cols} data={manyData} dataKey={rowKey} />,
      );
      expect(totalRenders(renderCounts)).toBe(50);

      // New array identity, same item objects: no row re-renders.
      rerender(
        <DataTable columns={cols} data={[...manyData]} dataKey={rowKey} />,
      );
      expect(totalRenders(renderCounts)).toBe(50);

      // One changed item: only that row re-renders.
      const changed = manyData.map((row) =>
        row.id === "r1" ? { ...row, name: "Changed" } : row,
      );
      rerender(<DataTable columns={cols} data={changed} dataKey={rowKey} />);
      expect(totalRenders(renderCounts)).toBe(51);
      expect(renderCounts.get("r1")).toBe(2);
      expect(renderCounts.get("r0")).toBe(1);
      expect(renderCounts.get("r2")).toBe(1);
    });

    it("re-renders only the rows whose getRowProps output changed", () => {
      const renderCounts = new Map<string, number>();
      const cols = countingColumns(renderCounts);
      // A new callback identity per selection, as ModTable builds it with
      // useCallback(..., [t, selectedModKey]):
      const getRowProps = (selected: string) => (row: Row) => ({
        className: row.id === selected ? "selected" : undefined,
      });

      const { rerender } = render(
        <DataTable
          columns={cols}
          data={manyData}
          dataKey={rowKey}
          getRowProps={getRowProps("r0")}
        />,
      );
      expect(totalRenders(renderCounts)).toBe(50);
      renderCounts.clear();

      rerender(
        <DataTable
          columns={cols}
          data={manyData}
          dataKey={rowKey}
          getRowProps={getRowProps("r1")}
        />,
      );

      // Only the previously and newly selected rows re-render, although the
      // getRowProps identity changed for all of them:
      expect(totalRenders(renderCounts)).toBe(2);
      expect(renderCounts.get("r0")).toBe(1);
      expect(renderCounts.get("r1")).toBe(1);
      expect(renderCounts.get("r2")).toBeUndefined();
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
        dataKey={rowKey}
      />,
    );
    const header = screen.getByTestId("custom-header");
    expect(
      within(header.closest("th") as HTMLElement).getByText(customHeaderLabel),
    ).toBeInTheDocument();
  });
});
