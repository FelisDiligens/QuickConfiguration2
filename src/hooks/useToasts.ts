import { AddToastOptions, useToastsStore } from "@/stores/toasts";

export function addToast(options: AddToastOptions): string {
  return useToastsStore.getState().addToast(options);
}

export function useToasts() {
  const toasts = useToastsStore((store) => store.toasts);
  const addToast = useToastsStore((store) => store.addToast);
  const removeToast = useToastsStore((store) => store.removeToast);
  const removeExpiredToasts = useToastsStore(
    (store) => store.removeExpiredToasts,
  );
  return {
    toasts,
    addToast,
    removeToast,
    removeExpiredToasts,
  };
}
