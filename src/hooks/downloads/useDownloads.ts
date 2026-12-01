import { downloadService } from "@/services/downloads";
import { useSyncExternalStore } from "react";

/**
 * Reactive state of the download service: completed downloads from downloads.json
 * and ongoing (in-memory) downloads.
 */
export function useDownloads() {
  return useSyncExternalStore(
    downloadService.subscribe,
    downloadService.getSnapshot,
  );
}
