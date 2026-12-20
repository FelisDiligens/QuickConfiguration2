import { tearDown } from "@formkit/drag-and-drop";
import {
  dragAndDrop,
  ReactDragAndDropConfig,
} from "@formkit/drag-and-drop/react";
import _ from "lodash";
import {
  Dispatch,
  RefObject,
  SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";

// Compare usage of dragAndDrop and tearDown with:
// https://github.com/formkit/drag-and-drop/blob/3d10d1bc63f65556ed3628f49d88042ffa6e4538/src/react/index.ts#L94

/**
 * Hook for adding drag and drop/sortable support to a reactive list of items.
 * Pass `null` for `values`/`setValues` when the list is not reorderable:
 * nothing is mounted then (no MutationObserver, no listeners).
 */
export function useDragAndDrop<E extends HTMLElement, T = unknown>(
  values: T[] | null,
  setValues: Dispatch<SetStateAction<T[]>> | null,
  parentRef: RefObject<E | null>,
  options: Partial<
    ReactDragAndDropConfig<RefObject<E | null> | HTMLElement, T[]>
  > = {},
) {
  // Options are compared by value instead of identity: Callers usually pass an
  // inline options object, which would otherwise re-create the drag and drop
  // instance (leaking a MutationObserver each time) on every render.
  const optionsRef = useRef(options);
  const [prevOptions, setPrevOptions] = useState(options);
  const [optionsVersion, setOptionsVersion] = useState(0);
  if (!_.isEqual(prevOptions, options)) {
    setPrevOptions(options);
    setOptionsVersion((version) => version + 1);
  }

  // Keep the latest options in a ref; only read/write it inside effects.
  useEffect(() => {
    optionsRef.current = options;
  });

  useEffect(() => {
    if (values === null || setValues === null) return;
    dragAndDrop({
      parent: parentRef,
      state: [values, setValues],
      ...optionsRef.current,
    });
  }, [parentRef, values, setValues, optionsVersion]);

  useEffect(() => {
    const parent = parentRef.current;
    return () => {
      if (parent) {
        tearDown(parent);
      }
    };
  }, [parentRef]);
}
