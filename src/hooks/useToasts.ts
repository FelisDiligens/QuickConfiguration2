import { Toast, useToastsStore } from "@/stores/toasts";

export function addToast(
  title: string,
  text: string,
  variant?: Toast["variant"],
): string {
  return useToastsStore.getState().addToast(title, text, variant);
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
