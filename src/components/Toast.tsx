"use client";

/**
 * Toast notifications + promise-based confirm dialog for the dashboard.
 *
 * API:
 *   <ToastProvider>{children}</ToastProvider>   // once, in DashboardShell
 *   const toast = useToast();
 *   toast.success("Setoran terverifikasi.");
 *   toast.error("Gagal menyimpan.");
 *   const confirm = useConfirm();
 *   if (await confirm({ title: "Tolak setoran?", destructive: true })) { ... }
 *
 * Toasts auto-dismiss (success 4.5s, error 7s), are announced via
 * aria-live, and can be closed manually. The confirm dialog resolves
 * false on backdrop click / Esc / "Batal", true on the confirm button;
 * focus starts on "Batal" for destructive actions and returns to the
 * previously focused element when the dialog closes.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";

type ToastKind = "success" | "error";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

export interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
}

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

export type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ToastContext = createContext<ToastApi | null>(null);
const ConfirmContext = createContext<ConfirmFn | null>(null);

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast harus dipakai di dalam <ToastProvider>.");
  return ctx;
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx)
    throw new Error("useConfirm harus dipakai di dalam <ToastProvider>.");
  return ctx;
}

const MAX_TOASTS = 4;
const DISMISS_MS: Record<ToastKind, number> = { success: 4500, error: 7000 };

interface PendingConfirm {
  options: ConfirmOptions;
  resolve: (value: boolean) => void;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const confirmButtonsRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<Element | null>(null);

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (kind: ToastKind, message: string) => {
      const id = nextId.current++;
      setToasts((prev) => [...prev.slice(-(MAX_TOASTS - 1)), { id, kind, message }]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), DISMISS_MS[kind])
      );
    },
    [dismiss]
  );

  const toastApi = React.useMemo<ToastApi>(
    () => ({
      success: (message) => push("success", message),
      error: (message) => push("error", message),
    }),
    [push]
  );

  const confirm = useCallback<ConfirmFn>((options) => {
    restoreFocusRef.current = document.activeElement;
    return new Promise<boolean>((resolve) => {
      setPending((prev) => {
        // A second confirm supersedes the first; never leave it hanging.
        prev?.resolve(false);
        return { options, resolve };
      });
    });
  }, []);

  const settleConfirm = useCallback((value: boolean) => {
    setPending((prev) => {
      prev?.resolve(value);
      return null;
    });
    const target = restoreFocusRef.current;
    if (target instanceof HTMLElement) target.focus();
    restoreFocusRef.current = null;
  }, []);

  // Focus the safe button on open; Esc cancels.
  useEffect(() => {
    if (!pending) return;
    const buttons =
      confirmButtonsRef.current?.querySelectorAll<HTMLButtonElement>("button");
    const initial = pending.options.destructive ? buttons?.[0] : buttons?.[1];
    initial?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") settleConfirm(false);
      if (e.key === "Tab" && buttons && buttons.length > 0) {
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [pending, settleConfirm]);

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((timer) => clearTimeout(timer));
  }, []);

  const opts = pending?.options;

  return (
    <ToastContext.Provider value={toastApi}>
      <ConfirmContext.Provider value={confirm}>
        {children}

        {/* Toast stack */}
        <div
          aria-live="polite"
          aria-atomic="false"
          className="pointer-events-none fixed inset-x-4 bottom-4 z-[70] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-80"
        >
          <AnimatePresence initial={false}>
            {toasts.map((t) => (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                role={t.kind === "error" ? "alert" : "status"}
                className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border px-4 py-3 text-xs shadow-[0_12px_32px_rgba(0,0,0,0.55)] ${
                  t.kind === "success"
                    ? "border-[#22C55E]/60 bg-[#0F291A] text-[#86EFAC]"
                    : "border-[#E32935]/70 bg-[#410005] text-[#FFDAD7]"
                }`}
              >
                {t.kind === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <p className="min-w-0 flex-1 leading-relaxed">{t.message}</p>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="Tutup notifikasi"
                  className="shrink-0 rounded p-1 opacity-70 transition-opacity hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Confirm dialog */}
        <AnimatePresence initial={false}>
          {pending && opts && (
            <motion.div
              key="confirm-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) settleConfirm(false);
              }}
            >
              <motion.div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="confirm-dialog-title"
                aria-describedby={
                  opts.description ? "confirm-dialog-description" : undefined
                }
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                className="w-full max-w-md rounded-lg border border-[#A71924]/70 bg-[#141414] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.7)]"
              >
                <h2
                  id="confirm-dialog-title"
                  className="font-display text-xl tracking-[0.08em] uppercase text-[#F2EFE9]"
                >
                  {opts.title}
                </h2>
                {opts.description && (
                  <p
                    id="confirm-dialog-description"
                    className="mt-2 text-sm leading-relaxed text-[#9E9A97]"
                  >
                    {opts.description}
                  </p>
                )}
                <div
                  ref={confirmButtonsRef}
                  className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"
                >
                  <button
                    type="button"
                    onClick={() => settleConfirm(false)}
                    className="rounded border border-[#524E4C] bg-[#191919] px-4 py-2.5 min-h-[44px] font-mono text-xs text-[#F2EFE9] hover:border-[#9E9A97]"
                  >
                    {opts.cancelLabel ?? "Batal"}
                  </button>
                  <button
                    type="button"
                    onClick={() => settleConfirm(true)}
                    className="rounded bg-[#A71924] px-4 py-2.5 min-h-[44px] font-display text-xs tracking-[0.14em] uppercase text-[#F5F2F0] hover:bg-[#E32935]"
                  >
                    {opts.confirmLabel ?? "Ya, lanjutkan"}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}
