import { useHydration } from "@/hooks/useHydration";
import { act, renderHook, waitFor } from "@testing-library/react";
import { create } from "zustand";
import { createJSONStorage, persist, StateStorage } from "zustand/middleware";
import { describe, expect, it, vi } from "vitest";

interface State {
  count: number;
}

/** A zustand store whose persisted state is read from the given StateStorage. */
function createPersistedStore(stateStorage: StateStorage) {
  return create<State>()(
    persist((): State => ({ count: 0 }), {
      name: "hydration-test",
      storage: createJSONStorage(() => stateStorage),
    }),
  );
}

/** StateStorage whose `getItem` resolves only when the test releases it. */
function createControlledStorage() {
  let release: (value: string | null) => void = () => undefined;
  const state = {
    getItem: vi.fn(
      () =>
        new Promise<string | null>((resolve) => {
          release = resolve;
        }),
    ),
    setItem: vi.fn(async () => undefined),
    removeItem: vi.fn(async () => undefined),
  };
  return { state, release: (value: string | null) => release(value) };
}

describe("useHydration", () => {
  it("reports false until an async storage engine has finished hydrating", async () => {
    const controlled = createControlledStorage();
    const useStore = createPersistedStore(controlled.state);

    const { result } = renderHook(() => useHydration(useStore));
    expect(result.current).toBe(false);

    await act(async () => {
      controlled.release(JSON.stringify({ state: { count: 7 }, version: 0 }));
    });

    await waitFor(() => expect(result.current).toBe(true));
    expect(useStore.getState().count).toBe(7);
  });

  it("reports true on the first render when the store hydrated before mounting", async () => {
    const controlled = createControlledStorage();
    const useStore = createPersistedStore(controlled.state);
    controlled.release(JSON.stringify({ state: { count: 3 }, version: 0 }));
    await waitFor(() => expect(useStore.persist.hasHydrated()).toBe(true));

    const { result } = renderHook(() => useHydration(useStore));
    expect(result.current).toBe(true);
  });

  it("follows a manual rehydration", async () => {
    const controlled = createControlledStorage();
    const useStore = createPersistedStore(controlled.state);
    controlled.release(JSON.stringify({ state: { count: 1 }, version: 0 }));
    await waitFor(() => expect(useStore.persist.hasHydrated()).toBe(true));

    const { result } = renderHook(() => useHydration(useStore));
    expect(result.current).toBe(true);

    await act(async () => {
      const rehydrated = useStore.persist.rehydrate();
      controlled.release(JSON.stringify({ state: { count: 2 }, version: 0 }));
      await rehydrated;
    });

    await waitFor(() => expect(useStore.getState().count).toBe(2));
    expect(result.current).toBe(true);
  });
});
