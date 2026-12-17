import { pathJoinSync, shallowEquals } from "@/utils";
import { vi } from "vitest";

vi.unmock("@tauri-apps/plugin-os");
vi.mock("@tauri-apps/plugin-os", () => ({
  family: vi.fn(() => "windows"),
}));

describe("pathJoinSync", () => {
  it("should remove double back slashes", () => {
    const path = pathJoinSync(
      "C:\\Program Files (x86)\\",
      "\\Steam\\",
      "\\steamapps\\",
      "\\common\\",
      "\\\\Fallout 76",
    );
    expect(path).toBe(
      "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Fallout 76",
    );
  });

  it("should normalize forward and back slashes", () => {
    const path = pathJoinSync("C:/Program Files (x86)/", "Steam");
    expect(path).toBe("C:\\Program Files (x86)\\Steam");
  });

  it("should preserve UNC paths (\\\\?) on Windows.", () => {
    const path = pathJoinSync("\\\\?\\C:\\Windows\\", "System32");
    expect(path).toBe("\\\\?\\C:\\Windows\\System32");
  });
});

describe("shallowEquals", () => {
  it("compares identical references and primitives with Object.is", () => {
    const obj = { a: 1 };
    expect(shallowEquals(obj, obj)).toBe(true);
    expect(shallowEquals(1, 1)).toBe(true);
    expect(shallowEquals(NaN, NaN)).toBe(true); // unlike `===`
    expect(shallowEquals("a", "a")).toBe(true);
    expect(shallowEquals(1, 2)).toBe(false);
    expect(shallowEquals(null, null)).toBe(true);
    expect(shallowEquals(undefined, undefined)).toBe(true);
    expect(shallowEquals(0, -0)).toBe(false); // unlike `==`
  });

  it("compares plain objects one level deep", () => {
    expect(shallowEquals({ a: 1, b: "x" }, { a: 1, b: "x" })).toBe(true);
    expect(shallowEquals({ a: 1 }, { a: 2 })).toBe(false);
    expect(shallowEquals({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(shallowEquals({ a: 1, b: 2 }, { a: 1 })).toBe(false);
    // Nested values are compared by reference only:
    const nested = { n: 1 };
    expect(shallowEquals({ nested }, { nested })).toBe(true);
    expect(shallowEquals({ nested: { n: 1 } }, { nested: { n: 1 } })).toBe(
      false,
    );
    // Key order is irrelevant:
    expect(shallowEquals({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
    // Null-prototype objects count as plain objects:
    const noProto = Object.assign(Object.create(null) as object, { a: 1 });
    expect(shallowEquals(noProto, { a: 1 })).toBe(true);
  });

  it("does not treat a missing key as equal to an undefined value", () => {
    expect(shallowEquals({ x: 1, y: undefined }, { x: 1, z: undefined })).toBe(
      false,
    );
    expect(shallowEquals({ x: 1, y: undefined }, { x: 1 })).toBe(false);
    expect(shallowEquals({ x: 1 }, { x: 1, y: undefined })).toBe(false);
    expect(shallowEquals({ x: undefined }, { x: undefined })).toBe(true);
  });

  it("compares shallow arrays by length and elements", () => {
    expect(shallowEquals([], [])).toBe(true);
    expect(shallowEquals([1, 2], [1, 2])).toBe(true);
    expect(shallowEquals([1, 2], [2, 1])).toBe(false);
    expect(shallowEquals([1], [1, 2])).toBe(false);
    expect(shallowEquals([1, 2], [1, 3])).toBe(false);
    // Nested arrays are compared by reference only:
    expect(shallowEquals([[1]], [[1]])).toBe(false);
    // Sparse holes are not own keys, so the length has to be compared as well:
    const sparse: (number | undefined)[] = [1, undefined, 3];
    delete sparse[1];
    expect(sparse).toHaveLength(3);
    expect(Object.keys(sparse)).toHaveLength(2);
    expect(shallowEquals(sparse, [1, undefined, 3])).toBe(false);
    expect(shallowEquals(sparse, sparse)).toBe(true);
  });

  it("does not compare arrays with plain objects", () => {
    expect(shallowEquals([], {})).toBe(false);
    expect(shallowEquals({ 0: 1, length: 1 }, [1])).toBe(false);
  });

  it("only compares non-plain objects by reference", () => {
    expect(shallowEquals(new Date(0), new Date(0))).toBe(false);
    expect(shallowEquals(new Date(0), new Date(1))).toBe(false);
    const date = new Date(0);
    expect(shallowEquals(date, date)).toBe(true);

    expect(shallowEquals(new Map([["a", 1]]), new Map([["a", 1]]))).toBe(false);
    expect(shallowEquals(new Set([1]), new Set([1]))).toBe(false);
    expect(shallowEquals(/a/g, /a/g)).toBe(false);
    expect(shallowEquals(new Uint8Array([1]), new Uint8Array([1]))).toBe(false);

    class Thing {
      readonly value = 1;
    }
    expect(shallowEquals(new Thing(), new Thing())).toBe(false);
    expect(shallowEquals({ thing: new Thing() }, { thing: new Thing() })).toBe(
      false,
    );

    // A plain object never equals a non-plain one, even with the same own keys:
    expect(shallowEquals(Object.assign(new Date(0), { a: 1 }), { a: 1 })).toBe(
      false,
    );
  });
});
