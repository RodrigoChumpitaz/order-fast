import type { ReactNode } from "react";
import clsx from "clsx";
import { TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency, PAYMENT_METHOD_LABEL } from "@/lib/format";
import type { PaymentMethod } from "@/types";
import type { ProductSales, ReportSummary } from "./api";
import { VS_PREVIOUS, type CompareText } from "./compare";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

// Colores categóricos de la paleta: se distinguen entre sí y del rojo de error
const SERIES = ["var(--color-primary)", "#0ea5e9", "#14b8a6", "#f59e0b", "#d946ef", "#94a3b8"];

const AXIS = { fontSize: 12, fill: "var(--color-muted)" };

function formatPeriod(period: string, granularity: "day" | "month") {
  const [year, month, day] = period.split("-");
  return granularity === "day" ? `${Number(day)}/${Number(month)}` : `${MONTHS[Number(month) - 1]} ${year.slice(2)}`;
}

const compactCurrency = (value: number) => (value >= 1000 ? `S/ ${(value / 1000).toFixed(1)}k` : `S/ ${value}`);

export function Panel({ title, subtitle, action, children, className }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx("min-w-0 rounded-xl border border-border bg-surface p-4 sm:p-5", className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold text-ink">{title}</h2>
          {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function EmptyChart({ text = "Sin ventas en este periodo." }: { text?: string }) {
  return <div className="flex h-48 items-center justify-center rounded-lg bg-background text-sm text-muted">{text}</div>;
}

/** Variación porcentual frente al periodo anterior. Para cancelaciones, bajar es bueno. */
function Delta({ current, previous, invert = false, text }: { current: number; previous: number; invert?: boolean; text: CompareText }) {
  if (previous === 0) return <span className="text-xs text-muted">{current > 0 ? text.none : "—"}</span>;
  const change = ((current - previous) / previous) * 100;
  if (Math.abs(change) < 0.5) return <span className="text-xs text-muted">{text.same}</span>;
  const good = invert ? change < 0 : change > 0;
  const Icon = change > 0 ? TrendingUp : TrendingDown;
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <span className={clsx("inline-flex items-center gap-1 font-semibold", good ? "text-status-delivered" : "text-status-cancelled")}>
        <Icon size={14} aria-hidden />
        {change > 0 ? "+" : ""}
        {change.toFixed(0)}%
      </span>
      <span className="text-muted">{text.vs}</span>
    </span>
  );
}

export function KpiCard({
  label,
  value,
  icon: Icon,
  current,
  previous,
  invert,
  compare = VS_PREVIOUS,
  hint,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  current?: number;
  previous?: number;
  invert?: boolean;
  compare?: CompareText;
  hint?: string;
}) {
  const hasDelta = current !== undefined && previous !== undefined;
  return (
    <div className="min-w-0 rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-muted">{label}</span>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon size={17} aria-hidden />
        </span>
      </div>
      <p className="mt-2 font-display text-2xl font-bold tabular-nums text-ink">{value}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2">
        {hasDelta && <Delta current={current} previous={previous} invert={invert} text={compare} />}
        {hint && <span className="text-xs text-muted">{hasDelta ? `· ${hint}` : hint}</span>}
      </div>
    </div>
  );
}

function ChartTooltip({ active, payload, label, money = true }: { active?: boolean; payload?: { value: number; name: string }[]; label?: string; money?: boolean }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-md">
      {label && <p className="mb-1 font-semibold text-ink">{label}</p>}
      {payload.map((item) => (
        <p key={item.name} className="text-muted">
          {item.name}: <span className="font-semibold text-ink">{money ? formatCurrency(item.value) : item.value}</span>
        </p>
      ))}
    </div>
  );
}

export function SalesChart({ data }: { data: ReportSummary }) {
  if (data.sales.every((point) => point.revenue === 0)) return <EmptyChart />;
  const points = data.sales.map((point) => ({ ...point, label: formatPeriod(point.period, data.range.granularity) }));
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} minTickGap={8} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} width={56} tickFormatter={compactCurrency} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--color-background)" }} />
          <Bar dataKey="revenue" name="Ventas" fill="var(--color-primary)" radius={[6, 6, 0, 0]} maxBarSize={48} animationDuration={400} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barras horizontales con el nombre a la izquierda: se leen bien con nombres largos de platos */
export function ProductBars({ products, metric = "quantity" }: { products: ProductSales[]; metric?: "quantity" | "revenue" }) {
  if (products.length === 0) return <EmptyChart />;
  const max = Math.max(...products.map((p) => p[metric]), 1);
  return (
    <ol className="space-y-2.5">
      {products.map((product, index) => (
        <li key={product.productId} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
          <span className="text-xs font-semibold tabular-nums text-muted">{index + 1}</span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{product.name}</p>
            <div className="mt-1 h-1.5 rounded-full bg-background">
              <div className="h-1.5 rounded-full bg-primary" style={{ width: `${(product[metric] / max) * 100}%` }} />
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold tabular-nums text-ink">
              {metric === "quantity" ? `${product.quantity} u.` : formatCurrency(product.revenue)}
            </p>
            <p className="text-xs tabular-nums text-muted">
              {metric === "quantity" ? formatCurrency(product.revenue) : `${product.quantity} u.`}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function BottomProducts({ products }: { products: ProductSales[] }) {
  if (products.length === 0) return <EmptyChart text="No hay platos activos en la carta." />;
  return (
    <ul className="divide-y divide-border">
      {products.map((product) => (
        <li key={product.productId} className="flex items-center justify-between gap-3 py-2.5">
          <span className="min-w-0 truncate text-sm text-ink">{product.name}</span>
          <span
            className={clsx(
              "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums",
              product.quantity === 0 ? "bg-status-cancelled/15 text-status-cancelled" : "bg-background text-muted",
            )}
          >
            {product.quantity === 0 ? "Sin ventas" : `${product.quantity} u.`}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function CategoryChart({ data }: { data: ReportSummary["byCategory"] }) {
  if (data.length === 0) return <EmptyChart />;
  return (
    <div style={{ height: Math.max(160, data.length * 44) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke="var(--color-border)" />
          <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={compactCurrency} />
          <YAxis type="category" dataKey="category" tick={AXIS} tickLine={false} axisLine={false} width={104} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--color-background)" }} />
          <Bar dataKey="revenue" name="Ventas" fill="var(--color-primary)" radius={[0, 6, 6, 0]} barSize={22} animationDuration={400} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const paymentLabel = (method: string) => PAYMENT_METHOD_LABEL[method as PaymentMethod] ?? "Sin registrar";

export function PaymentChart({ data }: { data: ReportSummary["paymentMethods"] }) {
  if (data.length === 0) return <EmptyChart />;
  const total = data.reduce((sum, item) => sum + item.revenue, 0) || 1;
  const rows = data.map((item) => ({ ...item, label: paymentLabel(item.method) }));
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
      <div className="mx-auto h-40 w-40">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="revenue" nameKey="label" innerRadius="62%" outerRadius="100%" paddingAngle={2} stroke="none" animationDuration={400}>
              {rows.map((row, index) => (
                <Cell key={row.method} fill={SERIES[index % SERIES.length]} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="space-y-2">
        {rows.map((row, index) => (
          <li key={row.method} className="flex items-center gap-3 text-sm">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: SERIES[index % SERIES.length] }} />
            <span className="min-w-0 flex-1 truncate text-ink">{row.label}</span>
            <span className="tabular-nums text-muted">{((row.revenue / total) * 100).toFixed(0)}%</span>
            <span className="w-20 text-right font-semibold tabular-nums text-ink">{formatCurrency(row.revenue)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Mapa de calor día × hora: solo muestra las horas en que hubo pedidos, para no dibujar la madrugada vacía */
export function PeakHoursHeatmap({ data }: { data: ReportSummary["peakHours"] }) {
  if (data.length === 0) return <EmptyChart />;
  const hours = data.map((cell) => cell.hour);
  const first = Math.min(...hours);
  const last = Math.max(...hours);
  const range = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const counts = new Map(data.map((cell) => [`${cell.dow}-${cell.hour}`, cell.orders]));
  const max = Math.max(...data.map((cell) => cell.orders));
  const busiest = data.reduce((top, cell) => (cell.orders > top.orders ? cell : top), data[0]);

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full border-separate" style={{ borderSpacing: 3 }}>
          <thead>
            <tr>
              <th className="w-10" />
              {range.map((hour) => (
                <th key={hour} className="min-w-7 text-center text-[11px] font-medium tabular-nums text-muted">
                  {hour}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAYS.map((day, index) => (
              <tr key={day}>
                <th className="pr-1 text-left text-xs font-medium text-muted">{day}</th>
                {range.map((hour) => {
                  const orders = counts.get(`${index + 1}-${hour}`) ?? 0;
                  const intensity = orders ? 15 + Math.round((orders / max) * 85) : 0;
                  return (
                    <td
                      key={hour}
                      title={`${day} ${hour}:00 · ${orders} pedido${orders === 1 ? "" : "s"}`}
                      className="h-7 rounded-md"
                      style={{
                        background: orders
                          ? `color-mix(in srgb, var(--color-primary) ${intensity}%, transparent)`
                          : "var(--color-background)",
                      }}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">
        Hora más concurrida: <span className="font-semibold text-ink">{DAYS[busiest.dow - 1]} de {busiest.hour}:00 a {busiest.hour + 1}:00</span> ({busiest.orders}{" "}
        pedido{busiest.orders === 1 ? "" : "s"}).
      </p>
    </div>
  );
}
