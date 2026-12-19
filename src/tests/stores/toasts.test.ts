import { TOAST_MAX_AGE, useToastsStore } from "@/stores/toasts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("toasts store", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useToastsStore.setState({ toasts: [] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("adds a new toast with a generated key if no key is passed", () => {
    const key = useToastsStore.getState().addToast({
      title: "Title",
      text: "Text",
      variant: "success",
    });

    const toasts = useToastsStore.getState().toasts;
    expect(toasts).toHaveLength(1);
    expect(toasts[0]).toEqual({
      key,
      title: "Title",
      text: "Text",
      variant: "success",
      created: Date.now(),
    });
  });

  it("generates unique keys for toasts without a key", () => {
    const key1 = useToastsStore.getState().addToast({ title: "Title 1" });
    const key2 = useToastsStore.getState().addToast({ title: "Title 2" });

    expect(key1).not.toEqual(key2);
    expect(useToastsStore.getState().toasts).toHaveLength(2);
  });

  it("uses the passed key for a new toast", () => {
    const key = useToastsStore.getState().addToast({
      key: "my-key",
      title: "Title",
    });

    expect(key).toEqual("my-key");
    expect(useToastsStore.getState().toasts).toHaveLength(1);
    expect(useToastsStore.getState().toasts[0]?.key).toEqual("my-key");
  });

  it("updates all fields of an existing toast with the same key", () => {
    vi.setSystemTime(0);
    useToastsStore.getState().addToast({
      key: "my-key",
      title: "Old title",
      text: "Old text",
      variant: "secondary",
    });

    vi.setSystemTime(1000);
    const key = useToastsStore.getState().addToast({
      key: "my-key",
      title: "New title",
      text: "New text",
      variant: "danger",
    });

    expect(key).toEqual("my-key");
    const toasts = useToastsStore.getState().toasts;
    expect(toasts).toHaveLength(1);
    expect(toasts[0]).toEqual({
      key: "my-key",
      title: "New title",
      text: "New text",
      variant: "danger",
      created: 1000,
    });
  });

  it("clears omitted fields when updating an existing toast", () => {
    useToastsStore.getState().addToast({
      key: "my-key",
      title: "Title",
      text: "Text",
      variant: "success",
    });

    useToastsStore.getState().addToast({ key: "my-key", title: "Title" });

    const toast = useToastsStore.getState().toasts[0];
    expect(toast?.text).toBeUndefined();
    expect(toast?.variant).toBeUndefined();
  });

  it("refreshes the created timestamp so an updated toast doesn't expire", () => {
    vi.setSystemTime(0);
    useToastsStore.getState().addToast({ key: "my-key", title: "Title" });

    // Update the toast shortly before it would expire:
    vi.setSystemTime(TOAST_MAX_AGE - 1000);
    useToastsStore.getState().addToast({ key: "my-key", title: "Title" });

    // The original toast would be expired by now, the updated one not:
    vi.setSystemTime(TOAST_MAX_AGE + 1000);
    useToastsStore.getState().removeExpiredToasts();

    expect(useToastsStore.getState().toasts).toHaveLength(1);
  });

  it("removes expired toasts", () => {
    vi.setSystemTime(0);
    useToastsStore.getState().addToast({ title: "Old toast" });
    vi.setSystemTime(TOAST_MAX_AGE);
    useToastsStore.getState().addToast({ title: "New toast" });

    vi.setSystemTime(TOAST_MAX_AGE + 1);
    useToastsStore.getState().removeExpiredToasts();

    const toasts = useToastsStore.getState().toasts;
    expect(toasts).toHaveLength(1);
    expect(toasts[0]?.title).toEqual("New toast");
  });

  it("removes a toast by key", () => {
    useToastsStore.getState().addToast({ key: "my-key", title: "Title" });
    useToastsStore.getState().addToast({ title: "Other toast" });

    useToastsStore.getState().removeToast("my-key");

    const toasts = useToastsStore.getState().toasts;
    expect(toasts).toHaveLength(1);
    expect(toasts[0]?.title).toEqual("Other toast");
  });
});
