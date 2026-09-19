import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function NeonButton({
  children,
  onClick,
  variant = "primary",
  className,
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "violet" | "gold" | "ghost" | "danger";
  className?: string;
  disabled?: boolean;
}) {
  const styles: Record<string, string> = {
    primary: "bg-neon text-neon-foreground hover:brightness-110 shadow-[0_0_20px_-4px_var(--neon)]",
    violet: "bg-violet text-foreground hover:brightness-110 shadow-[0_0_20px_-4px_var(--violet)]",
    gold: "bg-gold text-neon-foreground hover:brightness-110 shadow-[0_0_20px_-4px_var(--gold)]",
    danger: "bg-danger text-foreground hover:brightness-110",
    ghost: "bg-surface-2 text-foreground border border-border hover:bg-muted",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold tracking-wide transition-all duration-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40",
        styles[variant],
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Modal({
  open,
  children,
  onClose,
  wide,
}: {
  open: boolean;
  children: ReactNode;
  onClose?: () => void;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm animate-fade-in">
      <div
        className={cn(
          "w-full rounded-2xl border border-border bg-card p-6 shadow-2xl animate-scale-in",
          wide ? "max-w-2xl" : "max-w-md",
        )}
      >
        {children}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="mt-4 w-full rounded-lg py-2 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            Close
          </button>
        ) : null}
      </div>
    </div>
  );
}
