import { useCallback, useSyncExternalStore } from "react";
import { Mutate, StoreApi, UseBoundStore } from "zustand";

// https://docs.pmnd.rs/zustand/integrations/persisting-store-data#how-can-i-check-if-my-store-has-been-hydrated
/**
 * When using Zustand's `persist` middleware with an asynchronous storage engine,
 * this hook checks whether the store has been hydrated or not.
 *
 * `persist.hasHydrated()` is external mutable state, so it is read through
 * `useSyncExternalStore`: React re-reads the snapshot right after subscribing,
 * which covers hydration finishing between render and subscription (a
 * `onFinishHydration` listener registered that late would never be called).
 * @param useBoundStore The use hook returned from Zustand's `create` function
 * @returns Whether the store has been hydrated.
 */
export function useHydration<T>(
  useBoundStore: UseBoundStore<StoreWithPersist<T>>,
): boolean {
  const { persist } = useBoundStore;

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      // Both listeners are needed: `hasHydrated` also flips back to false while a
      // (manual) rehydration is in flight.
      const unsubFinishHydration = persist.onFinishHydration(onStoreChange);
      const unsubHydrate = persist.onHydrate(onStoreChange);
      return () => {
        unsubFinishHydration();
        unsubHydrate();
      };
    },
    [persist],
  );
  const getSnapshot = useCallback(() => persist.hasHydrated(), [persist]);

  return useSyncExternalStore(subscribe, getSnapshot);
}

type StoreWithPersist<T> = Mutate<StoreApi<T>, [["zustand/persist", unknown]]>;
