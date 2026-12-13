import { EventCallback, EventName, UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { useEffect, useRef } from "react";

const appWindow = getCurrentWebviewWindow();

interface SpectaEvent<T> {
  listen: (cb: EventCallback<T>) => Promise<UnlistenFn>;
  name: string;
}

/**
 * Listen to an event emitted by the backend or webview. The event must either be a global event or an event targetting this window.
 * Automatically removes event handler on component unmount.
 * @param event {EventName} Event name.
 * @param handler {EventCallback} Event handler.
 */
export default function useListen<T>(
  event: EventName | SpectaEvent<T>,
  handler: EventCallback<T>,
) {
  // Always call the latest handler without re-subscribing on every render.
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    const isEventName = typeof event === "string";
    const name = isEventName ? event : event.name;
    const listen: (cb: EventCallback<T>) => Promise<UnlistenFn> = isEventName
      ? (cb) => appWindow.listen(event as EventName, cb)
      : (cb) => event.listen(cb);
    const unlistenPromise = listen((ev) => handlerRef.current(ev)).catch(
      (reason) => {
        console.error(`[useListen] Listening to "${name}" failed: ${reason}`);
        throw reason;
      },
    );
    return () => {
      unlistenPromise.then((unlisten) => unlisten()).catch(console.error);
    };
  }, [event]);
}
