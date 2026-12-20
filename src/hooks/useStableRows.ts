import { shallowEquals } from "@/utils";
import { useState } from "react";

/**
 * Stabilizes the identity of row objects across renders: a row that is
 * shallowly equal to its predecessor keeps the previous object, so consumers
 * that memoize on row identity (e.g. the memoized `DataTable` rows) skip
 * re-rendering when only the array order or unrelated rows changed.
 *
 * The returned array also keeps its identity while nothing changed by value,
 * so consumers that memoize on the array itself (e.g. the `DataTable`'s
 * `data`/`rowReordering.values`) skip their work as well.
 *
 * Callers should memoize `candidates`: changes are detected by identity, and
 * memoized callers take a fast path that skips the stabilization entirely.
 * Unmemoized callers are still safe — the bail-out below prevents the
 * render-phase state update from looping — but re-stabilize on every render.
 *
 * Uses the derived-state-during-render pattern (as in `useDragAndDrop`)
 * because the react-hooks lint rules forbid reading refs during render.
 *
 * @param candidates Freshly computed rows
 * @param keyOf Unique key of a row, used to match rows across renders
 * @returns The stabilized rows
 */
export function useStableRows<TRow>(
  candidates: readonly TRow[],
  keyOf: (row: TRow) => string,
): TRow[] {
  const [stable, setStable] = useState<{
    candidates: readonly TRow[];
    rows: TRow[];
  } | null>(null);

  if (stable === null || stable.candidates !== candidates) {
    const previousByKey = new Map(
      (stable?.rows ?? []).map((row) => [keyOf(row), row]),
    );
    const rows = candidates.map((row) => {
      const previous = previousByKey.get(keyOf(row));
      return previous !== undefined && shallowEquals(previous, row)
        ? previous
        : row;
    });
    // Nothing changed by value (e.g. the caller rebuilds an equal array on
    // every render): keep the previous state instead of updating it, so the
    // render-phase update cannot loop. Returning the previous array (not the
    // fresh one) keeps the identity stable for consumers that memoize on it;
    // the next render re-runs this branch, which costs one shallow compare
    // per row and nothing else:
    if (stable !== null && shallowEquals(stable.rows, rows)) {
      return stable.rows;
    }
    setStable({ candidates, rows });
    return rows;
  }

  return stable.rows;
}
