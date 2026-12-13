import { windowCloseService } from "@/services/windowCloseService";
import { DependencyList, useEffect } from "react";

export default function useWindowClose(
  onWindowClose: () => undefined | Promise<void> | Promise<null>,
  deps: DependencyList,
  priority?: number,
) {
  // `deps` is forwarded to the effect on purpose (same API as useEffect's own
  // dependency array), so the linter cannot statically verify it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => windowCloseService.subscribe(onWindowClose, priority), deps);
}
