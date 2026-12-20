import { useDragAndDrop } from "@/hooks/useDragAndDrop";
import { shallowEquals } from "@/utils";
import { css, type SerializedStyles } from "@emotion/react";
import {
  faSearch,
  faSort,
  faSortDown,
  faSortUp,
  faX,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  columnFilteringFeature,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  flexRender,
  functionalUpdate,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type Row,
  type RowData,
} from "@tanstack/react-table";
import _ from "lodash";
import {
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type HTMLAttributes,
  type HTMLProps,
  type KeyboardEvent,
  type ReactNode,
  type SetStateAction,
} from "react";
import { Button, InputGroup, Table } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import Entry from "./Entry";
import { FlexCol, FlexRow } from "./Flex";

/** Declarative column definition for a {@link DataTable}. */
export interface TableColumn<TRow extends RowData, TItem = unknown> {
  /** Column header label. Also used as the column id. */
  name: string;
  /** Data accessor used for sorting, filtering and the default display. */
  selector: string | ((row: TRow) => TItem);
  /**
   * Value used as the sort key instead of `selector`. Useful when the selector
   * returns a formatted display string or a value the default sort cannot order
   * meaningfully (e.g. an object). Only used when `sortable`.
   */
  sortValue?: (row: TRow) => string | number | boolean | null | undefined;
  /**
   * If sortValue is not set, determines which TanStack Table sortFn is used.
   * Falls back to "auto".
   */
  sortFn?: "alphanumeric" | "text" | "datetime";
  /** Custom cell renderer. Defaults to the plain selector value. */
  cell?: (ctx: { row: TRow; value: TItem }) => ReactNode;
  /** Custom header content. Defaults to `name`. */
  header?: ReactNode;
  /** CSS classes applied to the `<td>` element. */
  className?: string | ((item: TItem) => string | undefined);
  /** CSS applied to both the `<th>` and `<td>` elements. */
  css?: SerializedStyles;
  /** Enable click-to-sort on this column's header. */
  sortable?: boolean;
  /** Include this column in the global search filter. */
  filterable?: boolean;
  /** Align cell content. */
  align?: "left" | "center" | "right";
  /** If true, stretches the column (`width: 100%`). Otherwise content-sized. */
  grow?: boolean;
  /** Allow cell text to wrap. */
  wrap?: boolean;
}

/** Row reordering configuration for a {@link DataTable}. */
export interface DataTableRowReordering<TRow> {
  values: TRow[];
  setValues: Dispatch<SetStateAction<TRow[]>>;
  /** CSS selector of the drag handle inside each row. Defaults to the whole row. */
  dragHandle?: string;
}

/** Imperative handle of a {@link DataTable}, exposed via its `ref` prop. */
export interface DataTableHandle<TRow extends RowData> {
  /** Returns the rows currently visible after filtering, in display order. */
  getFilteredRows: () => readonly TRow[];
}

/** Props of a {@link DataTable}. */
export interface DataTableProps<TRow extends RowData, TItem = unknown> {
  ref?: React.Ref<DataTableHandle<TRow>>;
  /** Defines the table's columns. */
  columns: readonly TableColumn<TRow, TItem>[];
  /** Defines the data that is used to build the table's rows. */
  data: readonly TRow[];
  /** Global search string used to filter the table rows. */
  filter?: string;
  /** Called when the table wants to change the global filter. */
  onFilterChange?: (filter: string) => void;
  /**
   * Maps a row to its unique key/id. Deliberately a function rather than a
   * property path: a wrong key is then a type error at the call site instead
   * of a silent `"undefined"` row id at runtime.
   */
  dataKey: (row: TRow) => string | number;
  /**
   * Allows rows to be reordered via drag and drop / Alt+Arrow keys.
   * Reordering is only ever active while no filter is set and no column sorting
   * is applied, i.e. while the displayed order matches the original list order.
   */
  rowReordering?: DataTableRowReordering<TRow>;
  /** Enables keyboard navigation (roving tabindex, arrows/Home/End, Enter, Delete, Alt+Arrows). */
  keyboardNavigation?: boolean;
  /** Called when a row is activated via Enter/Space. */
  onRowActivate?: (row: TRow) => void;
  /** Called when a row is deleted via Delete/Backspace. */
  onRowDelete?: (row: TRow) => void;
  /** Accessible label of a row, used in aria-live announcements. */
  getRowLabel?: (row: TRow) => string;
  /** Additional props for each `<tr>`, e.g. `className`, `draggable`, `aria-*`. */
  getRowProps?: (row: TRow) => HTMLProps<HTMLTableRowElement>;
  tbodyProps?: HTMLAttributes<HTMLTableSectionElement>;
  theadProps?: HTMLAttributes<HTMLTableSectionElement>;
  tableProps?: HTMLAttributes<HTMLTableElement>;
  tableCss?: SerializedStyles;
  theadCss?: SerializedStyles;
}

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    text: sortFn_text,
    datetime: sortFn_datetime,
  },
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: {
    includesString: filterFn_includesString,
  },
});

const focusableSelector = [
  "a[href]",
  "button:not(:disabled)",
  "input:not(:disabled)",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

/**
 * Elements that handle their own Enter/Space/Delete keys. Row-level shortcuts
 * must not hijack those keys when the event originates from such an element.
 */
const interactiveSelector = [
  "a[href]",
  "button",
  "input",
  "select",
  "textarea",
  "[contenteditable='true']",
].join(", ");

const tableCss = css`
  white-space: nowrap;
  & td,
  & th {
    padding: 5px 10px;
    vertical-align: middle;
  }
  & td.center,
  & th.center {
    text-align: center;
  }
  & td.right,
  & th.right {
    text-align: right;
  }
  & td.expand,
  & th.expand {
    width: 100%;
  }
  & td.wrap,
  & th.wrap {
    white-space: normal;
  }
  & tr:hover td,
  & tr.selected td {
    background-color: var(--bs-table-hover-bg);
  }
  & tr:focus-visible {
    outline: none;
  }
  & tr:focus-visible td {
    box-shadow: inset 0 2px 0 0 var(--bs-primary),
      inset 0 -2px 0 0 var(--bs-primary);
  }
  & tr:focus-visible td:first-of-type {
    box-shadow: inset 2px 0 0 0 var(--bs-primary),
      inset 0 2px 0 0 var(--bs-primary), inset 0 -2px 0 0 var(--bs-primary);
  }
  & tr:focus-visible td:last-of-type {
    box-shadow: inset -2px 0 0 0 var(--bs-primary),
      inset 0 2px 0 0 var(--bs-primary), inset 0 -2px 0 0 var(--bs-primary);
  }
`;

const theadCss = css`
  & th {
    font-weight: 600;
    font-size: 0.8em;
    opacity: 0.6;
  }
`;

const sortButtonCss = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  color: inherit;
  &:hover {
    color: var(--bs-primary);
  }
`;

type SortValue = string | number | boolean | null | undefined;

function compareSortValues(a: SortValue, b: SortValue): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b));
}

function columnClasses<TRow extends RowData, TItem>(
  column: TableColumn<TRow, TItem> | undefined,
) {
  return [
    column?.align,
    column?.grow ? "expand" : undefined,
    column?.wrap ? "wrap" : undefined,
  ]
    .filter((x) => !!x)
    .join(" ");
}

interface DataTableRowProps<TRow extends RowData, TItem = unknown> {
  /** TanStack row to render. Reused by the table while data/columns/state are unchanged. */
  row: Row<typeof features, TRow>;
  columnById: ReadonlyMap<string, TableColumn<TRow, TItem>>;
  /** Whether this row is the active row of the roving tabindex. */
  active: boolean;
  keyboardNavigation: boolean;
  getRowProps?: (row: TRow) => HTMLProps<HTMLTableRowElement>;
  onRowFocus: (rowId: string) => void;
  setRowRef: (rowId: string, el: HTMLTableRowElement | null) => void;
}

/** Assigns a DOM node to a React ref, whether it is a callback or an object ref. */
function assignRef(
  ref: React.Ref<HTMLTableRowElement> | undefined,
  el: HTMLTableRowElement | null,
) {
  if (typeof ref === "function") ref(el);
  else if (ref) ref.current = el;
}

function DataTableRowImpl<TRow extends RowData, TItem = unknown>(
  props: DataTableRowProps<TRow, TItem>,
) {
  const {
    row,
    columnById,
    active,
    keyboardNavigation,
    getRowProps,
    onRowFocus,
    setRowRef,
  } = props;
  const {
    className,
    onFocus,
    ref: userRef,
    ...rowProps
  } = getRowProps?.(row.original) ?? {};
  // Stable per row (and per userRef), so React doesn't detach/reattach the
  // ref on every render:
  const ref = useCallback(
    (el: HTMLTableRowElement | null) => {
      setRowRef(row.id, el);
      assignRef(userRef, el);
    },
    [setRowRef, row.id, userRef],
  );
  return (
    <tr
      data-row-id={row.id}
      {...rowProps}
      ref={ref}
      className={className}
      tabIndex={keyboardNavigation ? (active ? 0 : -1) : undefined}
      onFocus={(ev) => {
        if (keyboardNavigation) onRowFocus(row.id);
        onFocus?.(ev);
      }}
    >
      {row.getAllCells().map((cell) => {
        const column = columnById.get(cell.column.id);
        const value = cell.getValue() as TItem;
        const cellClassName = [
          columnClasses(column),
          typeof column?.className === "string"
            ? column.className
            : column?.className?.(value),
        ]
          .filter((x) => !!x)
          .join(" ");
        return (
          <td key={cell.id} className={cellClassName} css={column?.css}>
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </td>
        );
      })}
    </tr>
  );
}

/**
 * Compares the per-row props produced by `getRowProps`. Consumers rebuild the
 * callback when row-styling inputs change (e.g. `ModTable` on a selection
 * change); comparing the output instead of the function identity means only
 * the rows whose props actually changed re-render.
 */
function rowPropsEqual<TRow extends RowData, TItem>(
  prev: DataTableRowProps<TRow, TItem>,
  next: DataTableRowProps<TRow, TItem>,
): boolean {
  if (prev.getRowProps === next.getRowProps) return true;
  return shallowEquals(
    prev.getRowProps?.(prev.row.original),
    next.getRowProps?.(next.row.original),
  );
}

/**
 * A single `<tr>`. Memoized so that a re-render of the parent table (filter
 * keystroke, focus change, ...) skips rows whose inputs are unchanged:
 * TanStack reuses row objects while `data`/`columns`/state are unchanged,
 * and the comparator additionally keys on `row.original`, so rows also
 * survive a rebuilt `data` array around unchanged items. `getRowProps` is
 * compared by its per-row output (see {@link rowPropsEqual}).
 * The cast restores the generic signature that `memo()`'s types erase.
 */
const DataTableRow = memo(
  DataTableRowImpl,
  (prev, next) =>
    prev.row.id === next.row.id &&
    prev.row.original === next.row.original &&
    prev.columnById === next.columnById &&
    prev.active === next.active &&
    prev.keyboardNavigation === next.keyboardNavigation &&
    rowPropsEqual(prev, next) &&
    prev.onRowFocus === next.onRowFocus &&
    prev.setRowRef === next.setRowRef,
) as typeof DataTableRowImpl;

/**
 * A reusable data table with sorting, global filtering, drag-and-drop row
 * reordering and keyboard navigation, built on TanStack Table. Rows are
 * memoized: a re-render only re-renders the rows whose data, row props or
 * active state actually changed.
 */
export default function DataTable<TRow extends RowData, TItem = unknown>({
  ref,
  ...props
}: DataTableProps<TRow, TItem>) {
  const { t } = useTranslation();

  const { dataKey } = props;
  const keyOf = useCallback(
    (row: TRow): string => String(dataKey(row)),
    [dataKey],
  );

  const columns = useMemo<ColumnDef<typeof features, TRow>[]>(
    () =>
      props.columns.map((column) => {
        const selector = column.selector;
        const sortValue = column.sortValue;
        return {
          id: column.name,
          header: () => column.header ?? column.name,
          accessorFn:
            typeof selector === "string"
              ? (row: TRow) => _.get(row, selector)
              : selector,
          enableSorting: !!column.sortable,
          enableGlobalFilter: !!column.filterable,
          sortFn: !column.sortable
            ? undefined
            : sortValue
              ? (rowA, rowB) =>
                  compareSortValues(
                    sortValue(rowA.original),
                    sortValue(rowB.original),
                  )
              : (column.sortFn ?? "auto"),
          cell: (info) => {
            const value = info.getValue() as TItem;
            if (column.cell)
              return column.cell({
                row: info.row.original,
                value,
              });
            return value == null ? "" : String(value);
          },
        } satisfies ColumnDef<typeof features, TRow>;
      }),
    [props.columns],
  );

  const columnById = useMemo(
    () => new Map(props.columns.map((column) => [column.name, column])),
    [props.columns],
  );

  const [internalFilter, setInternalFilter] = useState("");
  const globalFilter = props.filter ?? internalFilter;

  const table = useTable({
    features,
    columns,
    data: props.data,
    getRowId: (row) => keyOf(row),
    state: { globalFilter },
    onGlobalFilterChange: (updater) => {
      const next = functionalUpdate(updater, globalFilter);
      if (props.onFilterChange) props.onFilterChange(next);
      else setInternalFilter(next);
    },
    globalFilterFn: "includesString",
    getColumnCanGlobalFilter: (column) =>
      "enableGlobalFilter" in column.columnDef &&
      column.columnDef.enableGlobalFilter === true,
  });

  const rows = table.getRowModel().rows;
  const sorting = table.state.sorting;

  useImperativeHandle(ref, () => ({
    getFilteredRows: () =>
      Object.freeze(table.getRowModel().rows.map((row) => row.original)),
  }));

  // Rows may only be reordered while the displayed order is the original list
  // order, i.e. no filter hides rows and no column sorting is applied. Otherwise
  // reordering the rendered rows would corrupt the underlying list order (e.g.
  // the mod load order).
  const reorderAllowed =
    !!props.rowReordering && !globalFilter && sorting.length === 0;

  // Drag and drop:
  const tbodyRef = useRef<HTMLTableSectionElement | null>(null);
  const fallbackValues = useMemo(() => [] as TRow[], []);
  const fallbackSetValues = useCallback<Dispatch<SetStateAction<TRow[]>>>(
    () => undefined,
    [],
  );
  useDragAndDrop(
    props.rowReordering?.values ?? fallbackValues,
    props.rowReordering?.setValues ?? fallbackSetValues,
    tbodyRef,
    {
      dragHandle: props.rowReordering?.dragHandle,
      disabled: !reorderAllowed,
    },
  );

  // Keyboard navigation:
  const keyboardNav = !!props.keyboardNavigation;
  const [focusedRowId, setFocusedRowId] = useState<string | undefined>();
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());
  const pendingFocusRef = useRef<string | undefined>(undefined);
  const activeRowId =
    focusedRowId && rows.some((row) => row.id === focusedRowId)
      ? focusedRowId
      : rows.at(0)?.id;

  // Bumped on every focusRow call so the focus effect below runs even when
  // the target row is already the focused one (e.g. Shift+Tab back to the row):
  const [focusNonce, setFocusNonce] = useState(0);

  const focusRow = useCallback((rowId: string) => {
    setFocusedRowId(rowId);
    pendingFocusRef.current = rowId;
    setFocusNonce((nonce) => nonce + 1);
  }, []);

  const setRowRef = useCallback(
    (rowId: string, el: HTMLTableRowElement | null) => {
      if (el) rowRefs.current.set(rowId, el);
      else rowRefs.current.delete(rowId);
    },
    [],
  );

  const handleRowFocus = useCallback((rowId: string) => {
    setFocusedRowId(rowId);
  }, []);

  useEffect(() => {
    const rowId = pendingFocusRef.current;
    if (!rowId) return;
    pendingFocusRef.current = undefined;
    rowRefs.current.get(rowId)?.focus({ preventScroll: true });
  }, [rows, activeRowId, focusNonce]);

  const [announcement, setAnnouncement] = useState("");

  const moveRow = (rowId: string, offset: number) => {
    const reordering = props.rowReordering;
    if (!reordering) return;
    const values = reordering.values;
    const index = values.findIndex((value) => keyOf(value) === rowId);
    const targetIndex = index + offset;
    if (index < 0 || targetIndex < 0 || targetIndex >= values.length) return;
    const next = [...values];
    const [item] = next.splice(index, 1);
    next.splice(targetIndex, 0, item);
    reordering.setValues(next);
    setAnnouncement(
      t("common.dataTable.aria.rowMoved", {
        label: props.getRowLabel?.(values[index]) ?? rowId,
        position: targetIndex + 1,
        total: next.length,
      }),
    );
    focusRow(rowId);
  };

  const handleTabKey = (
    ev: KeyboardEvent<HTMLTableSectionElement>,
    tr: Element,
    index: number,
  ) => {
    const focusables = Array.from(
      tr.querySelectorAll<HTMLElement>(focusableSelector),
    );
    if (
      !ev.shiftKey &&
      (ev.target === focusables.at(-1) ||
        (focusables.length === 0 && ev.target === tr))
    ) {
      const next = rows[index + 1];
      if (next) {
        ev.preventDefault();
        focusRow(next.id);
      }
    } else if (ev.shiftKey && ev.target === focusables[0]) {
      ev.preventDefault();
      focusRow(rows[index].id);
    }
  };

  const handleKeyDown = (ev: KeyboardEvent<HTMLTableSectionElement>) => {
    if (!ev.target || !(ev.target instanceof HTMLElement)) return;
    const tr = ev.target.closest("tr[data-row-id]");
    const rowId = tr?.getAttribute("data-row-id");
    const index = rows.findIndex((row) => row.id === rowId);
    if (!tr || !rowId || index < 0) return;
    const row = rows[index];

    // Tab traversal works from the row's focusable elements, so it is
    // handled before the interactive-control guard below.
    if (ev.key === "Tab") {
      handleTabKey(ev, tr, index);
      return;
    }

    // Interactive controls inside the row (buttons, checkboxes, links,
    // menus, ...) handle their own keys — only the row element or a
    // non-interactive descendant (e.g. a plain <td>) is a shortcut target.
    if (ev.target !== tr && ev.target.closest(interactiveSelector)) return;

    if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
      const offset = ev.key === "ArrowUp" ? -1 : 1;
      if (ev.altKey) {
        if (!reorderAllowed) return;
        ev.preventDefault();
        moveRow(rowId, offset);
      } else {
        const target = rows[index + offset];
        if (target) {
          ev.preventDefault();
          focusRow(target.id);
        }
      }
      return;
    }

    if (ev.key === "Home" || ev.key === "End") {
      ev.preventDefault();
      const target = ev.key === "Home" ? rows.at(0) : rows.at(-1);
      if (target) focusRow(target.id);
      return;
    }

    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      props.onRowActivate?.(row.original);
      return;
    }

    if (ev.key === "Delete" || ev.key === "Backspace") {
      ev.preventDefault();
      props.onRowDelete?.(row.original);
      return;
    }
  };

  const { onKeyDown: tbodyOnKeyDown, ...tbodyProps } = props.tbodyProps ?? {};

  return (
    <>
      {keyboardNav && (
        <span aria-live="polite" className="visually-hidden">
          {announcement}
        </span>
      )}
      <Table
        hover
        size="sm"
        css={[tableCss, props.tableCss]}
        {...props.tableProps}
      >
        <thead css={[theadCss, props.theadCss]} {...props.theadProps}>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const column = columnById.get(header.column.id);
                const sorted = header.column.getIsSorted();
                return (
                  <th
                    key={header.id}
                    className={columnClasses(column)}
                    css={column?.css}
                    aria-sort={
                      sorted
                        ? sorted === "asc"
                          ? "ascending"
                          : "descending"
                        : header.column.getCanSort()
                          ? "none"
                          : undefined
                    }
                  >
                    {header.isPlaceholder ? null : header.column.getCanSort() ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        css={sortButtonCss}
                      >
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                        <FontAwesomeIcon
                          icon={
                            sorted === "asc"
                              ? faSortUp
                              : sorted === "desc"
                                ? faSortDown
                                : faSort
                          }
                        />
                      </button>
                    ) : (
                      flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody
          ref={tbodyRef}
          onKeyDown={(ev) => {
            if (keyboardNav) handleKeyDown(ev);
            tbodyOnKeyDown?.(ev);
          }}
          {...tbodyProps}
        >
          {rows.map((row) => (
            <DataTableRow
              key={row.id}
              row={row}
              columnById={columnById}
              active={row.id === activeRowId}
              keyboardNavigation={keyboardNav}
              getRowProps={props.getRowProps}
              onRowFocus={handleRowFocus}
              setRowRef={setRowRef}
            />
          ))}
        </tbody>
      </Table>
    </>
  );
}

/** Props of a {@link DataTableSearchBar}. */
export interface DataTableSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

/** Search row for use above a {@link DataTable}, wired to its `filter` prop. */
export function DataTableSearchBar(props: DataTableSearchBarProps) {
  return (
    <FlexRow
      fullWidth
      center
      gap="5px"
      css={css`
        padding: 5px;
        & input {
          font-size: 0.8em;
        }
      `}
    >
      <FlexCol css={css`padding: 0 8px;`}>
        <FontAwesomeIcon icon={faSearch} />
      </FlexCol>
      <InputGroup>
        <Entry
          value={props.value}
          onChange={props.onChange}
          placeholder={props.placeholder}
        />
        {props.value && (
          <Button variant="outline-danger" onClick={() => props.onChange("")}>
            <FontAwesomeIcon icon={faX} />
          </Button>
        )}
      </InputGroup>
    </FlexRow>
  );
}
