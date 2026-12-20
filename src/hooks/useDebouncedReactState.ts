import { useCallback, useMemo, useRef, useState } from "react";
import { ControlFunctions, Options, useDebouncedCallback } from "use-debounce";

/**
 * Wraps a React state (`useState`) and "caches" it with an own internal `useState`.
 * The internal state is updated immediately, but the external state's update is debounced.
 */
export function useDebouncedReactState<T>(
  state: T,
  setter: React.Dispatch<React.SetStateAction<T>>,
  wait: number,
  options?: Options,
): [T, React.Dispatch<React.SetStateAction<T>> & ControlFunctions<undefined>] {
  const [cachedState, setCachedState] = useState(state);
  const [prevState, setPrevState] = useState(state);
  const pendingUpdates = useRef<((prev: T) => T)[]>([]);
  const commit = useDebouncedCallback(
    () => {
      const updates = pendingUpdates.current;
      pendingUpdates.current = [];
      if (updates.length > 0)
        setter((prev) => updates.reduce((acc, update) => update(acc), prev));
    },
    wait,
    options,
  );
  // Sync the cached state when the external state changes and no debounced
  // update is in flight (adjust during render instead of in an effect).
  // Object.is instead of !== so a NaN state doesn't retrigger the sync forever:
  if (!Object.is(state, prevState)) {
    setPrevState(state);
    if (!commit.isPending() && state != cachedState) setCachedState(state);
  }
  const setValue = useCallback(
    (value: React.SetStateAction<T>) => {
      setCachedState(value);
      if (typeof value === "function")
        pendingUpdates.current.push(value as (prev: T) => T);
      else pendingUpdates.current = [() => value];
      commit();
    },
    [commit],
  );
  const wrappedSetter = useMemo<
    React.Dispatch<React.SetStateAction<T>> & ControlFunctions<undefined>
  >(
    () =>
      // pendingUpdates is only read when the returned setter is invoked (event
      // handlers), never during render, so passing the setter here is safe.
      // eslint-disable-next-line react-hooks/refs
      Object.assign(setValue, {
        flush: () => commit.flush() || undefined,
        cancel: () => commit.cancel(),
        isPending: () => commit.isPending(),
      }),
    [setValue, commit],
  );
  return [cachedState, wrappedSetter];
}
