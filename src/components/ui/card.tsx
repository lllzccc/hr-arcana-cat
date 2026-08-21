import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <article className={cn("arc-card", className)} {...props} />;
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("arc-card-meta", className)} {...props} />;
}

export function CardTitle({ children }: { children: ReactNode }) {
  return <h3>{children}</h3>;
}

export function CardDescription({ children }: { children: ReactNode }) {
  return <p>{children}</p>;
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={className} {...props} />;
}

export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("arc-card-actions", className)} {...props} />;
}