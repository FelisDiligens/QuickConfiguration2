import { formatMessage } from "@/lib/logging";
import { LogLevel } from "@tauri-apps/plugin-log";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(() => Promise.resolve()),
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: mocks.invoke,
}));

describe("formatMessage", () => {
  it("joins the arguments with spaces", () => {
    expect(formatMessage(["foo", "bar"])).toBe("foo bar");
  });

  it("inspects non-string arguments", () => {
    expect(formatMessage([{ a: 1 }, 42, null])).toBe("{ a: 1 } 42 null");
  });

  it("returns an empty string without arguments", () => {
    expect(formatMessage([])).toBe("");
  });

  it("substitutes %s", () => {
    expect(formatMessage(["Hello %s!", "world"])).toBe("Hello world!");
  });

  it("substitutes %d and %i with integers", () => {
    expect(formatMessage(["%d %i", 42, "7"])).toBe("42 7");
    expect(formatMessage(["%d", 3.9])).toBe("3");
  });

  it("substitutes %f with a float", () => {
    expect(formatMessage(["%f", "3.5"])).toBe("3.5");
  });

  it("inspects objects passed to %o and %O", () => {
    expect(formatMessage(["%o and %O", { a: 1 }, [1, 2]])).toBe(
      "{ a: 1 } and [ 1, 2 ]",
    );
  });

  it("inspects objects passed to %s instead of calling String() on them", () => {
    expect(formatMessage(["%s", { a: 1 }])).toBe("{ a: 1 }");
  });

  it("does not substitute when the first argument is not a string", () => {
    expect(formatMessage([42, "%s", "foo"])).toBe("42 %s foo");
  });

  it("turns %c into an empty string and consumes its argument", () => {
    expect(formatMessage(["%cHello", "color: red"])).toBe("Hello");
  });

  it("keeps the escaped percent sign of %%", () => {
    expect(formatMessage(["100%% of %s", "them"])).toBe("100% of them");
  });

  it("keeps specifiers without a matching argument", () => {
    expect(formatMessage(["%s and %d"])).toBe("%s and %d");
    expect(formatMessage(["100%"])).toBe("100%");
  });

  it("keeps unknown specifiers and neither consumes nor skips arguments", () => {
    expect(formatMessage(["%x", "foo"])).toBe("%x foo");
  });

  it("appends the arguments that no specifier consumed", () => {
    expect(formatMessage(["%s", "foo", "bar", { a: 1 }])).toBe(
      "foo bar { a: 1 }",
    );
  });
});

describe("console forwarding", () => {
  beforeEach(() => {
    mocks.invoke.mockClear();
  });

  it("forwards a formatted message to the log plugin", async () => {
    console.warn("Loading %d mods from %s", 7, "profile.ini");

    await vi.waitFor(() => expect(mocks.invoke).toHaveBeenCalledOnce());
    expect(mocks.invoke).toHaveBeenCalledWith(
      "plugin:log|log",
      expect.objectContaining({
        level: LogLevel.Warn,
        message: "Loading 7 mods from profile.ini",
      }),
    );
  });
});
