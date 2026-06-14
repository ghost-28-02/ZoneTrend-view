import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

type Variant = "default" | "supply" | "demand" | "outline" | "muted";

const variants: Record<Variant, string> = {
  default: "bg-primary/15 text-primary border-transparent",
  supply: "bg-supply/15 text-supply border-transparent",
  demand: "bg-demand/15 text-demand border-transparent",
  outline: "border-border text-muted-foreground",
  muted: "bg-muted text-muted-foreground border-transparent",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { variant?: Variant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
