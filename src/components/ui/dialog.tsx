"use client";

import { useEffect, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Dialog({
  open,
  onClose,
  labelledBy,
  className,
  children
}: {
  open: boolean;
  onClose: () => void;
  labelledBy?: string;
  className?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className={cn("arc-overlay", className)} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
      <div className="arc-veil" aria-hidden="true" />
      {children}
    </div>
  );
}

export function DialogContent({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={cn("arc-grimoire", className)} {...props} />;
}

export function DialogHeader({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <header className={cn("arc-head", className)} {...props} />;
}

export function DialogTitle({ id, className, children }: { id?: string; className?: string; children: ReactNode }) {
  return (
    <h2 id={id} className={cn("arc-title", className)}>
      {children}
    </h2>
  );
}

export function DialogDescription({ className, children }: { className?: string; children: ReactNode }) {
  return <p className={cn("arc-lede", className)}>{children}</p>;
}