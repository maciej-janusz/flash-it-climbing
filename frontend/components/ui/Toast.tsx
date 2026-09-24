"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, Info } from "lucide-react";

type ToastType = "success" | "error" | "info";

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
  onClick?: () => void;
}

let toastListeners: ((toasts: Toast[]) => void)[] = [];
let toasts: Toast[] = [];
const toastTimers = new Map<string, ReturnType<typeof setTimeout>>();

const scheduleDismiss = (id: string) => {
  const existingTimer = toastTimers.get(id);
  if (existingTimer) clearTimeout(existingTimer);
  toastTimers.set(id, setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    toastTimers.delete(id);
    toastListeners.forEach((listener) => listener(toasts));
  }, 5000));
};

export const showToast = (message: string, type: ToastType = "info", onClick?: () => void) => {
  // Repeated failures (e.g. autosave retries on a flaky connection) shouldn't stack
  // duplicate toasts — refresh the existing one's lifetime instead of piling on new ones.
  const existing = toasts.find((t) => t.message === message && t.type === type);
  if (existing) {
    scheduleDismiss(existing.id);
    return;
  }

  const id = Math.random().toString(36).substring(2, 9);
  toasts = [...toasts, { id, message, type, onClick }];
  toastListeners.forEach((listener) => listener(toasts));
  scheduleDismiss(id);
};

export function ToastContainer() {
  const [activeToasts, setActiveToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const listener = (newToasts: Toast[]) => setActiveToasts(newToasts);
    toastListeners.push(listener);
    return () => {
      toastListeners = toastListeners.filter((l) => l !== listener);
    };
  }, []);

  return (
    // Pinned to both edges on phones: anchoring only to the right with a 300px
    // minimum pushed the toast off the left of a 320px screen.
    <div className="fixed bottom-4 inset-x-4 sm:bottom-8 sm:right-8 sm:left-auto sm:inset-x-auto z-[var(--z-toast)] flex flex-col gap-3 pointer-events-none">
      {activeToasts.map((toast) => (
        <div
          key={toast.id}
          onClick={toast.onClick}
          role={toast.onClick ? "button" : "status"}
          className={`px-6 py-4 rounded-2xl shadow-2xl backdrop-blur-xl border flex items-center gap-3 animate-slide-up pointer-events-auto w-full sm:w-auto sm:min-w-[300px] sm:max-w-md ${
            toast.onClick ? "cursor-pointer hover:brightness-125" : ""
          } ${
            toast.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
              : toast.type === "error"
              ? "bg-red-500/10 border-red-500/20 text-red-400"
              : "bg-flash-primary/10 border-flash-primary/20 text-flash-primary"
          }`}
        >
          <span className="text-xl">
            {toast.type === "success" ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : toast.type === "error" ? (
              <XCircle className="w-5 h-5" />
            ) : (
              <Info className="w-5 h-5" />
            )}
          </span>
          <p className="font-bold text-sm tracking-wide min-w-0 break-words">
            {toast.message}
            {toast.onClick && <span className="underline ml-1">↗</span>}
          </p>
        </div>
      ))}
    </div>
  );
}
