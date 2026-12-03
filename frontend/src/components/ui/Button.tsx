import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "dangerGhost" | "ghost";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary-hover",
  secondary: "bg-surface text-ink border border-border hover:bg-background",
  danger: "bg-danger text-white hover:bg-danger-hover",
  // Para acciones destructivas repetidas en cada fila: discretas hasta pasar el mouse
  dangerGhost:
    "bg-surface text-status-cancelled border border-border hover:bg-status-cancelled/10 hover:border-status-cancelled/40",
  ghost: "bg-transparent text-ink hover:bg-background",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    />
  );
}
