import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "danger-ghost" | "whatsapp" | "light";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  // Every variant draws a 1px border (transparent or tinted) so buttons side by side line up and read as solid shapes.
  primary:
    "border-action-hover bg-gradient-to-b from-[#2d66bd] to-action text-white shadow-[0_6px_16px_-6px_rgba(36,87,166,0.6),inset_0_1px_0_rgba(255,255,255,0.18)] " +
    "hover:from-action hover:to-action-hover hover:shadow-[0_10px_22px_-8px_rgba(36,87,166,0.7),inset_0_1px_0_rgba(255,255,255,0.18)]",
  secondary:
    "border-action-line bg-surface-container-lowest text-action shadow-sm hover:border-action hover:bg-action-soft",
  ghost: "border-transparent text-action hover:border-action-line/70 hover:bg-action-soft",
  danger: "border-error bg-error text-on-error shadow-[0_6px_16px_-6px_rgba(186,26,26,0.55)] hover:bg-[#9a1515]",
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
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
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
