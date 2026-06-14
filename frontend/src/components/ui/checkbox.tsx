"use client";

import type { InputHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: string;
}

export function Checkbox({ className, label, id, ...props }: CheckboxProps) {
  return (
    <label htmlFor={id} className={cn("flex cursor-pointer select-none items-center gap-2 text-xs", className)}>
      <input
        id={id}
        type="checkbox"
        className="h-3.5 w-3.5 cursor-pointer rounded border-border bg-background accent-[hsl(var(--primary))]"
        {...props}
      />
      {label && <span className="text-foreground">{label}</span>}
    </label>
  );
}
