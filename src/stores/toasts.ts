import { create } from "zustand";

export const TOAST_MAX_AGE = 5000; // msec

export interface Toast {
  key: string;
  title: string;
  text?: string;
  variant?: "secondary" | "success" | "danger" | "warning";
  created: number;
}

export interface AddToastOptions {
  /**
   * Identifies the toast. If a toast with this key already exists, all its
   * fields (including `created`) are updated instead of adding a new toast.
   * If omitted, a random UUID is generated and a new toast is always added.
   */
  key?: string;
  title: string;
  text?: string;
  variant?: Toast["variant"];
}

export interface ToastsStore {
  toasts: Toast[];
  addToast: (options: AddToastOptions) => string;
  removeToast: (key: string) => void;
  removeExpiredToasts: () => void;
}

export const useToastsStore = create<ToastsStore>()((set, get) => ({
  toasts: [],
  addToast: ({ key, title, text, variant }) => {
    const toastKey = key ?? crypto.randomUUID();
    const now = Date.now();
    if (get().toasts.some((toast) => toast.key === toastKey)) {
      set({
        toasts: get().toasts.map((toast) =>
          toast.key === toastKey
            ? { ...toast, title, text, variant, created: now }
            : toast,
        ),
      });
      return toastKey;
    }
    set({
      toasts: [
        ...get().toasts,
        {
          key: toastKey,
          title,
          text,
          variant,
          created: now,
        },
      ],
    });
    return toastKey;
  },
  removeToast: (key) => {
    set({
      toasts: get().toasts.filter((toast) => toast.key !== key),
    });
  },
  removeExpiredToasts: () => {
    const now = Date.now();
    set({
      toasts: get().toasts.filter(
        (toast) => now - toast.created < TOAST_MAX_AGE,
      ),
    });
  },
}));
