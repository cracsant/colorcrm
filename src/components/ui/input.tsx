import * as React from "react";
import { cn } from "@/lib/utils";

const fieldControlClass =
  "flex h-9 w-full rounded-lg border border-border bg-surface-2/80 px-3 py-1 text-sm text-text placeholder:text-muted/80 transition-colors hover:border-border-strong focus-visible:border-accent/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 disabled:cursor-not-allowed disabled:opacity-45";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(fieldControlClass, className)} {...props} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(fieldControlClass, "h-auto min-h-20 py-2", className)}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      fieldControlClass,
      "appearance-none whitespace-nowrap pr-8 select-chevron",
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";
