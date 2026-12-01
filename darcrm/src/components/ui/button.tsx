import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "danger-ghost" | "whatsapp" | "light";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-primary-container text-on-primary shadow-sm hover:bg-primary hover:shadow-md",
  secondary: "border border-outline-variant/50 bg-surface-container-lowest text-on-surface hover:border-outline-variant hover:bg-surface-container-low",
  ghost: "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface",
  danger: "bg-error-container text-on-error-container hover:bg-error hover:text-on-error",
  "danger-ghost": "text-error hover:bg-error-container hover:text-on-error-container",
  whatsapp: "bg-secondary text-on-secondary shadow-sm hover:bg-on-secondary-fixed-variant hover:shadow-md",
  light: "bg-surface-container-lowest text-primary shadow-sm hover:bg-surface-container-low",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-9 px-space-md font-label-md text-label-md",
  md: "h-10 px-space-lg font-label-md text-label-md",
  lg: "h-12 px-space-xl font-headline-sm text-headline-sm",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string): string {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-150",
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
