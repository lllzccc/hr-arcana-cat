"use client";

import { cn } from "@/lib/utils";

export type SegmentOption<T extends string = string> = {
  value: T;
  label: string;
  count?: number;
};

export function Segmented<T extends string>({
  value,
  onValueChange,
  options,
  label,
  className,
  disabled
}: {
  value: T;
  onValueChange: (value: T) => void;
  options: SegmentOption<T>[];
  label?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <div className={cn("arc-seg", className)} role="tablist" aria-label={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            className={selected ? "is-active" : ""}
            disabled={disabled}
            onClick={() => onValueChange(option.value)}
          >
            {option.label}
            {option.count != null ? <em>{option.count}</em> : null}
          </button>
        );
      })}
    </div>
  );
}