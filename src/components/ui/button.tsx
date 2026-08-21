import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  iconOnly?: boolean;
  loading?: boolean;
  children: ReactNode;
};

export function Button({
  variant = "secondary",
  iconOnly = false,
  loading = false,
  className,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "button",
        `button-${variant}`,
        iconOnly && "button-icon",
        className
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 size={16} aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
