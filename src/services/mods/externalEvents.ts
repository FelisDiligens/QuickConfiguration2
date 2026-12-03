import { nxmLinksQueueService } from "@/services/nxm";
import { useModalStore } from "@/stores/modals";
import { TauriEvent } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { PhysicalPosition } from "@tauri-apps/api/window";
import { installFromPaths } from "./installation";
import { isDownloadPending, requestDownloadLinks } from "./modDownloads";

const appWindow = getCurrentWebviewWindow();

interface TauriDragDropEvent {
  paths?: string[];
  position?: PhysicalPosition;
}

let initialized = false;

/**
 * Installs the global listeners for user-initiated mod actions that originate
 * outside of React components: files dropped onto the app window and nxm://
 * links opened with the app. Idempotent — call once at app startup.
 */
export function initModsExternalListeners() {
  if (initialized) return;
  initialized = true;

  // React to drag and drop:
  void appWindow
    .listen<TauriDragDropEvent>(TauriEvent.DRAG_DROP, (e) => {
      const paths = e.payload.paths;
      if (paths && paths.length > 0) {
        installFromPaths(paths, {}).catch(console.error);
      }
    })
    .catch((reason) =>
      console.error(
        `[initModsExternalListeners] Listening to "${TauriEvent.DRAG_DROP}" failed:`,
        reason,
      ),
    );

  // React to opened NXM links:
  setInterval(() => {
    if (isDownloadPending()) return; // If currently busy, skip.
    if (useModalStore.getState().isAnyOpen()) return; // If currently any modal is shown, skip.
    const nxmLink = nxmLinksQueueService.next();
    if (!nxmLink) return; // If link is undefined/null, skip.
    requestDownloadLinks(nxmLink).catch(console.error);
  }, 1000);
}
