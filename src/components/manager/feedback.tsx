import { createContext, ReactNode, useCallback, useContext, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// ---- Toasts ----

type ToastTone = "success" | "error" | "info";
interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
}

const ToastContext = createContext<(message: string, tone?: ToastTone) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const notify = useCallback(
    (message: string, tone: ToastTone = "success") => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-3), { id, tone, message }]);
      window.setTimeout(() => dismiss(id), tone === "error" ? 7000 : 4000);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="pointer-events-none fixed inset-x-3 bottom-3 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:items-end">
        {toasts.map((toast) => {
          const Icon = toast.tone === "success" ? CheckCircle2 : toast.tone === "error" ? AlertTriangle : Info;
          return (
            <div
              key={toast.id}
              role={toast.tone === "error" ? "alert" : "status"}
              className={cn(
                "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-xl animate-in fade-in-0 slide-in-from-bottom-2",
                toast.tone === "success" && "border-tide-500/20 bg-tide-900 text-sand-50",
                toast.tone === "error" && "border-red-500/30 bg-red-600 text-white",
                toast.tone === "info" && "border-border/10 bg-card text-foreground"
              )}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="flex-1 leading-snug">{toast.message}</p>
              <button type="button" onClick={() => dismiss(toast.id)} className="opacity-70 hover:opacity-100" aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

// ---- Confirmation dialog ----

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  confirmDisabled?: boolean;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel = "Confirm",
  destructive,
  busy,
  confirmDisabled,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(value) => !busy && onOpenChange(value)}>
      <DialogContent className="max-w-md" hideClose={busy}>
        <DialogHeader className="border-b-0 pb-0">
          <div className="flex items-start gap-3">
            {destructive && (
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-red-500/10 text-red-600 dark:text-red-300">
                <AlertTriangle className="h-5 w-5" />
              </span>
            )}
            <div>
              <DialogTitle className="text-xl">{title}</DialogTitle>
              {description && <DialogDescription asChild><div>{description}</div></DialogDescription>}
            </div>
          </div>
        </DialogHeader>
        {children && <DialogBody className="pt-3">{children}</DialogBody>}
        <DialogFooter className="border-t-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button variant={destructive ? "destructive" : "default"} onClick={onConfirm} loading={busy} disabled={confirmDisabled}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---- Small shared bits ----

export function StatTile({ label, value, tone = "default", icon }: { label: string; value: number | string; tone?: "default" | "green" | "amber" | "red" | "gold"; icon?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-border/10 bg-card p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-widest2 text-muted-foreground">{label}</p>
        {icon && (
          <span
            className={cn(
              "grid h-8 w-8 place-items-center rounded-full [&_svg]:h-4 [&_svg]:w-4",
              tone === "green" && "bg-tide-500/10 text-tide-600 dark:text-tide-300",
              tone === "amber" && "bg-amber-500/10 text-amber-600 dark:text-amber-300",
              tone === "red" && "bg-red-500/10 text-red-600 dark:text-red-300",
              tone === "gold" && "bg-gold-400/15 text-gold-600 dark:text-gold-300",
              tone === "default" && "bg-secondary text-foreground/70"
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <p className="mt-2 font-display text-3xl font-semibold text-tide-900 dark:text-sand-50">{value}</p>
    </div>
  );
}

export const fieldClass =
  "flex h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label className="text-xs font-semibold uppercase tracking-widest2 text-muted-foreground">{label}</label>
      {children}
      {error ? <p className="text-xs text-red-600 dark:text-red-300">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
