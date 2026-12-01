import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "danger-ghost" | "whatsapp" | "light";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  // Every variant draws a 1px border (transparent or tinted) so buttons side by side line up and read as solid shapes.
  primary:
    "border-primary bg-primary-container text-on-primary shadow-[0_1px_2px_rgba(11,31,58,0.25),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-primary hover:shadow-md",
  secondary:
    "border-outline-variant bg-surface-container-lowest text-on-surface shadow-sm hover:border-primary-container/60 hover:bg-secondary-container/60 hover:text-primary-container",
  ghost: "border-transparent text-on-surface-variant hover:border-outline-variant/60 hover:bg-surface-container-low hover:text-on-surface",
  danger: "border-error/30 bg-error-container text-on-error-container hover:bg-error hover:text-on-error",
  "danger-ghost": "border-transparent text-error hover:border-error/30 hover:bg-error-container hover:text-on-error-container",
  whatsapp:
    "border-primary bg-primary text-on-primary shadow-[0_1px_2px_rgba(11,31,58,0.25),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-primary-container hover:shadow-md",
  light: "border-white bg-surface-container-lowest text-primary shadow-md ring-4 ring-white/15 hover:bg-secondary-container hover:ring-white/25",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-9 px-space-md font-label-md text-label-md",
  md: "h-10 px-space-lg font-label-md text-label-md",
  lg: "h-12 px-space-xl font-headline-sm text-headline-sm",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string): string {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-150",
    "active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60",
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-container",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function ButtonLink({ variant, size, className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
