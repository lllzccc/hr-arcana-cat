import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type FieldShellProps = {
  label: string;
  help?: string;
  className?: string;
  children: ReactNode;
};

export function FieldShell({ label, help, className, children }: FieldShellProps) {
  return (
    <div className={cn("arc-field", className)}>
      <span className="arc-label">{label}</span>
      {children}
      {help ? <span className="arc-help">{help}</span> : null}
    </div>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn("arc-input", className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn("arc-select", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn("arc-textarea", className)} {...props} />;
}

export function Checkbox({
  label,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className={cn("arc-check", className)}>
      <input type="checkbox" {...props} />
      {label}
    </label>
  );
}