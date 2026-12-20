import { useStableRows } from "@/hooks/useStableRows";
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

interface Row {
  id: string;
  value: number;
}

const keyOf = (row: Row) => row.id;

describe("useStableRows", () => {
  it("reuses row objects that are shallowly equal to their predecessor", () => {
    const { result, rerender } = renderHook(
      ({ candidates }: { candidates: Row[] }) =>
        useStableRows(candidates, keyOf),
      {
        initialProps: {
          candidates: [
            { id: "a", value: 1 },
            { id: "b", value: 2 },
          ],
        },
      },
    );
    const before = result.current;

    // New array with fresh but equal row objects:
    rerender({
      candidates: [
        { id: "a", value: 1 },
        { id: "b", value: 2 },
      ],
    });

    expect(result.current[0]).toBe(before[0]);
    expect(result.current[1]).toBe(before[1]);
  });

  it("rebuilds only the rows that changed", () => {
    const { result, rerender } = renderHook(
      ({ candidates }: { candidates: Row[] }) =>
        useStableRows(candidates, keyOf),
      {
        initialProps: {
          candidates: [
            { id: "a", value: 1 },
            { id: "b", value: 2 },
          ],
        },
      },
    );
    const before = result.current;

    rerender({
      candidates: [
        { id: "a", value: 1 },
        { id: "b", value: 3 },
      ],
    });

    expect(result.current[0]).toBe(before[0]);
    expect(result.current[1]).not.toBe(before[1]);
    expect(result.current[1].value).toBe(3);
  });

  it("keeps row identity across a pure reorder", () => {
    const { result, rerender } = renderHook(
      ({ candidates }: { candidates: Row[] }) =>
        useStableRows(candidates, keyOf),
      {
        initialProps: {
          candidates: [
            { id: "a", value: 1 },
            { id: "b", value: 2 },
          ],
        },
      },
    );
    const before = result.current;

    rerender({
      candidates: [
        { id: "b", value: 2 },
        { id: "a", value: 1 },
      ],
    });

    expect(result.current[0]).toBe(before[1]);
    expect(result.current[1]).toBe(before[0]);
  });

  it("does not loop when the caller passes unmemoized candidates", () => {
    // A fresh array with equal content on every render:
    const { result, rerender } = renderHook(() =>
      useStableRows([{ id: "a", value: 1 }], keyOf),
    );
    const before = result.current[0];

    rerender();
    rerender();

    expect(result.current[0]).toBe(before);
  });
});
