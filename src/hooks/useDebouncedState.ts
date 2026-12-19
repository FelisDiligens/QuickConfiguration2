import { useState } from "react";
import { Options, useDebouncedCallback } from "use-debounce";

export { useDebouncedReactState } from "./useDebouncedReactState";

/**
 * Wraps an external state and "caches" it with an own internal `useState`.
 * The internal state is updated immediately, but the external state's update is debounced.
 */
export function useDebouncedState<T>(
  state: T,
  setter: (value: T) => void,
  wait: number,
  options?: Options,
): [T, (value: T) => void] {
  const [cachedState, setCachedState] = useState(state);
  const [prevState, setPrevState] = useState(state);
  const debouncedSetter = useDebouncedCallback(setter, wait, options);
  // Sync the cached state when the external state changes (adjust during render
  // instead of in an effect, so the UI never shows the stale value).
  // Object.is instead of !== so a NaN state doesn't retrigger the sync forever:
  if (!Object.is(state, prevState)) {
    setPrevState(state);
    if (state != cachedState) setCachedState(state);
  }
  return [
    cachedState,
    (value: T) => {
      setCachedState(value);
      debouncedSetter(value);
    },
  ];
}
