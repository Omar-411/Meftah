"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: ReactNode;
  icon?: string;
  /** "danger" tints the header icon for destructive confirmations. */
  tone?: "default" | "danger";
  className?: string;
  children: ReactNode;
}

/** Native <dialog>: focus trap, Échap and the backdrop come from the browser. Clicking outside closes it. */
export function Modal({ open, onClose, title, subtitle, icon, tone = "default", className, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      aria-labelledby="modal-title"
      className={cn(
        "m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-0 text-on-surface shadow-2xl backdrop:bg-on-surface/40 backdrop:backdrop-blur-sm",
        className,
      )}
    >
      {open && (
        <div className="max-h-[85vh] overflow-y-auto p-space-lg">
          <div className="mb-space-md flex items-start gap-space-sm">
            {icon && (
              <span
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                  tone === "danger" ? "bg-error-container text-error" : "bg-primary-fixed/40 text-primary",
                )}
              >
                <Icon name={icon} className="text-[22px]" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h2 id="modal-title" className="font-display text-[20px] font-semibold leading-tight text-on-surface">
                {title}
              </h2>
              {subtitle && <p className="mt-0.5 font-body-sm text-body-sm text-on-surface-variant">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
            >
              <Icon name="close" className="text-[20px]" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
