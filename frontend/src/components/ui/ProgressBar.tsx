// Barra de avance: el brillo que la recorre indica que todavía hay algo en marcha
export function ProgressBar({ percent, active }: { percent: number; active: boolean }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-border">
      <div
        className="relative h-full animate-bar-fill overflow-hidden rounded-full bg-primary transition-[width] duration-1000 ease-out motion-reduce:animate-none motion-reduce:transition-none"
        style={{ width: `${percent}%` }}
      >
        {active && (
          <span className="absolute inset-0 animate-shimmer bg-linear-to-r from-transparent via-white/60 to-transparent motion-reduce:hidden" />
        )}
      </div>
    </div>
  );
}
