"use client";

import { useEffect, type ComponentProps, type InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import type { FormState } from "@/lib/form-state";
import { formatAmount } from "@/domain/shared/format";
import { cn } from "@/lib/cn";
import { announce } from "@/lib/toast";
import { ACCENT, type Accent } from "./accent";
import { Icon } from "./icon";
import { Dropdown, type DropdownProps } from "./dropdown";

export const inputClass =
  "w-full h-10 px-space-md bg-surface-container-lowest rounded-lg text-on-surface font-body-md text-body-md placeholder:text-outline " +
  "border border-outline-variant shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] hover:border-action-line focus:outline-none focus:border-action focus:ring-2 focus:ring-action/20 transition-all " +
  "aria-[invalid=true]:border-error aria-[invalid=true]:bg-error-container/30";

interface FieldProps {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Field({ label, htmlFor, hint, error, aside, className, children }: FieldProps) {
  return (
    // min-w-0: inside a grid, a field never grows past its column (a long <option> would otherwise widen the page).
    <div className={cn("min-w-0", className)}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="font-label-md text-label-md text-on-surface">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="mt-1 font-label-sm text-label-sm text-error">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 font-label-sm text-label-sm text-on-surface-variant">{hint}</p>
      )}
    </div>
  );
}

export function TextInput({ className, error, ...props }: InputHTMLAttributes<HTMLInputElement> & { error?: string }) {
  return <input type="text" aria-invalid={error ? true : undefined} className={cn(inputClass, className)} {...props} />;
}

export function Textarea({ className, error, ...props }: ComponentProps<"textarea"> & { error?: string }) {
  return (
    <textarea
      aria-invalid={error ? true : undefined}
      className={cn(inputClass, "h-auto min-h-24 resize-y py-2 leading-relaxed", className)}
      {...props}
    />
  );
}

/** Same props and <option> children as a native <select>, rendered as the app's custom dropdown. */
export function SelectInput({ className, children, ...props }: Omit<SelectHTMLAttributes<HTMLSelectElement>, "multiple" | "size"> & Pick<DropdownProps, "density" | "searchable">) {
  return (
    <Dropdown fieldClassName={className} {...props}>
      {children}
    </Dropdown>
  );
}

interface UnitInputProps {
  id: string;
  value: number;
  onChange: (value: number) => void;
  unit: string;
  unitWidthClass?: string;
  emphasized?: boolean;
  error?: string;
}

/** Digits-only numeric field with a fixed unit suffix (TND, m²...). */
export function UnitInput({ id, value, onChange, unit, unitWidthClass = "pr-12", emphasized, error }: UnitInputProps) {
  return (
    <div className="relative flex items-center">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        aria-invalid={error ? true : undefined}
        value={formatAmount(value)}
        onChange={(event) => onChange(Number(event.target.value.replace(/\D/g, "")) || 0)}
        className={cn(inputClass, unitWidthClass, emphasized && "font-currency-display text-currency-display")}
      />
      <span className="pointer-events-none absolute right-3 font-label-md text-label-md font-semibold text-on-surface-variant">{unit}</span>
    </div>
  );
}

interface StepperProps {
  id: string;
  value: number;
  min?: number;
  max?: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}

export function Stepper({ id, value, min = 0, max = 20, format, onChange }: StepperProps) {
  const stepButton =
    "flex h-8 w-8 items-center justify-center rounded-md bg-surface-container-lowest font-headline-sm text-headline-sm font-bold text-action shadow-sm ring-1 ring-action-line/60 transition-colors hover:bg-action-soft disabled:text-outline disabled:opacity-40 disabled:ring-outline-variant";
  return (
    <div className="flex h-10 items-center rounded-lg border border-outline-variant bg-surface-container-low px-space-xs">
      <button type="button" aria-label="Diminuer" className={stepButton} disabled={value <= min} onClick={() => onChange(value - 1)}>
        -
      </button>
      <output id={id} className="w-full text-center font-label-md text-label-md text-on-surface">
        {format(value)}
      </output>
      <button type="button" aria-label="Augmenter" className={stepButton} disabled={value >= max} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string; dotClassName?: string }>;
  onChange: (value: T) => void;
  fullWidth?: boolean;
}

export function Segmented<T extends string>({ label, value, options, onChange, fullWidth }: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("rounded-lg border border-outline-variant/60 bg-surface-container-low p-1", fullWidth ? "grid" : "inline-flex")}
      style={fullWidth ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex items-center justify-center gap-1 rounded-md px-space-md py-1.5 font-label-md text-label-md transition-all",
              active ? "bg-action font-semibold text-white shadow-[0_4px_10px_-4px_rgba(36,87,166,0.7)]" : "text-on-surface-variant hover:bg-action-soft hover:text-action",
            )}
          >
            {active && option.dotClassName && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Every form already renders this with its action state, so it is the single place that raises the toast.
 * Errors also stay inline (next to the fields); success is toast-only unless `inlineSuccess` replaces the form.
 */
export function FormMessage({ state, inlineSuccess = false }: { state: FormState; inlineSuccess?: boolean }) {
  useEffect(() => {
    announce(state);
  }, [state]);

  if (state.status === "idle" || !state.message) return null;
  const isError = state.status === "error";
  if (!isError && !inlineSuccess) return null;
  return (
    <p
      role={isError ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-lg px-space-md py-2 font-body-sm text-body-sm",
        isError ? "bg-error-container text-on-error-container" : "bg-secondary-container/50 text-on-secondary-container",
      )}
    >
      <Icon name={isError ? "error" : "check_circle"} className="mt-0.5 text-[18px]" />
      <span>{state.message}</span>
    </p>
  );
}

export function SectionCard({
  id,
  icon,
  accent = "module",
  title,
  subtitle,
  aside,
  children,
}: {
  /** Anchor for in-page navigation (scroll-margin keeps it clear of the sticky top bar). */
  id?: string;
  icon: string;
  /** Strip + icon tile colour; defaults to the page's module colour. */
  accent?: Accent;
  title: string;
  subtitle?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const colors = ACCENT[accent];
  return (
    <section id={id} className="card relative scroll-mt-24 overflow-hidden p-space-lg">
      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1 bg-gradient-to-b", colors.strip)} />
      <div className="mb-space-md flex items-center justify-between gap-space-sm border-b border-outline-variant/30 pb-space-md">
        <div className="flex items-center gap-space-sm">
          <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", colors.tile)}>
            <Icon name={icon} className="text-[20px]" />
          </span>
          <div>
            <h2 className="font-headline-sm text-headline-sm text-on-surface">{title}</h2>
            {subtitle && <p className="font-body-sm text-body-sm text-on-surface-variant">{subtitle}</p>}
          </div>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}
