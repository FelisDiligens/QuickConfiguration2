import { Nullish } from "@/types";
import { family } from "@tauri-apps/plugin-os";

/** Wraps `setTimeout` so it can be used like: `await sleep(500);` */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Whether UI animations (e.g. the modal fade) are enabled. Disabled under
 * vitest (`import.meta.env.MODE === "test"`), where jsdom reports empty
 * transition durations and react-bootstrap ends up calling `setTimeout`
 * with `NaN`. Enabled in dev and production builds.
 */
export const animationsEnabled = import.meta.env.MODE !== "test";

/**
 * @param startAt Inclusive
 * @param endAt Exclusive
 * @returns {number[]} an array with numbers from `startAt` to `endAt` (excluding `endAt`).
 */
export function range(startAt: number, endAt: number) {
  return [...Array(endAt - startAt).keys()].map((i) => i + startAt);
}

export function pathJoinSync(...paths: string[]) {
  const isWindows = family() === "windows";
  const pathSep = isWindows ? "\\" : "/";
  // UNC path handling:
  if (isWindows) {
    const rootPath = paths.at(0);
    if (rootPath?.startsWith("\\\\")) {
      return (
        "\\\\" +
        [rootPath.substring(2), ...paths.slice(1)]
          .join(pathSep)
          .replace(/[\\/]+/g, pathSep)
      );
    }
  }
  return paths.join(pathSep).replace(/[\\/]+/g, pathSep);
}

export function pathStripPrefixSync(basePath: string, path: string): string {
  return path.replace(basePath, "").replace(/^[\\/]/, "") || ".";
}

/** If the given value is null or undefined then it returns the defaultValue. */
export function unwrapOr<T>(value: Nullish<T>, defaultValue: T): T {
  return value !== null && value !== undefined ? value : defaultValue;
}

/** Formats a number of bytes into a human-readable string. */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";

  const units = ["B", "kiB", "MiB", "GiB", "TiB", "PiB"];
  const threshold = 1024;
  let value = bytes;
  let unitIndex = 0;

  while (value >= threshold && unitIndex < units.length - 1) {
    value /= threshold;
    unitIndex++;
  }

  const formattedValue =
    value < 10 && unitIndex > 0 ? value.toFixed(2) : Math.floor(value);
  return `${formattedValue} ${units[unitIndex]}`;
}

/** Formats a duration given in milliseconds into a human-readable string. */
export function formatDuration(ms: number): string {
  const seconds = ms / 1000;
  if (seconds >= 60) {
    const minutes = Math.floor(seconds / 60);
    const restSeconds = Math.round(seconds % 60);
    return `${minutes} min ${restSeconds} s`;
  }
  return seconds < 10 ? `${seconds.toFixed(1)} s` : `${Math.round(seconds)} s`;
}

/**
 * Shallow equality for arrays and plain objects, comparing one level deep with `Object.is`.
 *
 * Only plain objects (`Object.prototype` or `null` prototype) and arrays are compared member by
 * member. Dates, Maps, Sets, class instances and the like are not inspected: they are only equal
 * when they are the same reference, since two of them can differ in state that has no own
 * enumerable keys (e.g. `new Date(0)` vs. `new Date(1)`).
 *
 * @param a First value
 * @param b Second value
 * @returns Whether both values are shallowly equal
 */
export function shallowEquals(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!isObjectLike(a) || !isObjectLike(b)) return false;

  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const bothArrays = Array.isArray(a) && Array.isArray(b);
  // Sparse arrays don't report their holes as own keys, so compare the length as well:
  if (bothArrays && a.length !== b.length) return false;
  if (!bothArrays && (!isPlainObject(a) || !isPlainObject(b))) return false;

  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  return (
    aKeys.length === bKeys.length &&
    // `Object.hasOwn` is required: without it, a key that only exists in `b` but holds
    // `undefined` would pass for a key that only exists in `a` and holds `undefined` too.
    aKeys.every((key) => Object.hasOwn(b, key) && Object.is(a[key], b[key]))
  );
}

function isObjectLike(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
