import { installFromPaths } from "@/services/mods";
import {
  getCurrentWebviewWindow,
  WebviewWindow,
} from "@tauri-apps/api/webviewWindow";
import { t } from "i18next";

const appWindow = getCurrentWebviewWindow();
let dndWindow: WebviewWindow | null = null;

export function openDragAndDropWindow() {
  if (dndWindow) {
    dndWindow.setFocus().catch(console.error);
    return;
  }
  const webview = new WebviewWindow("dragAndDropWindow", {
    url: "dnd-window.html",
    title: t("dragAndDropWindow.title"),
    dragDropEnabled: true,
    width: 400,
    height: 300,
  });

  webview
    .once("tauri://created", () => {
      console.log("Drag and drop window successfully created");
    })
    .catch((reason) =>
      console.error("Couldn't listen to tauri://created:", reason),
    );

  webview
    .once("tauri://error", (e) => {
      console.error("Error creating drag and drop window:", e);
      dndWindow = null;
    })
    .catch((reason) =>
      console.error("Couldn't listen to tauri://error:", reason),
    );

  webview
    .once("tauri://destroyed", () => {
      dndWindow = null;
    })
    .catch((reason) =>
      console.error("Couldn't listen to tauri://destroyed:", reason),
    );

  webview
    .onDragDropEvent((e) => {
      if (e.payload.type === "drop") {
        installFromPaths(e.payload.paths, {}).catch(console.error);
        appWindow.setFocus().catch(console.error);
      }
    })
    .catch((reason) =>
      console.error("Couldn't listen to Tauri drag and drop events:", reason),
    );

  dndWindow = webview;
}
