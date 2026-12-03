import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { CircleSlash, Receipt, ShoppingBag, Wallet } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { formatCurrency } from "@/lib/format";
import { fetchReportSummary, limaToday, shiftDate } from "./api";
import { BottomProducts, CategoryChart, KpiCard, Panel, PaymentChart, PeakHoursHeatmap, ProductBars, SalesChart } from "./charts";

type Preset = "today" | "7d" | "30d" | "month" | "year" | "custom";

const PRESETS: { id: Preset; label: string }[] = [
  { id: "today", label: "Hoy" },
  { id: "7d", label: "7 días" },
  { id: "30d", label: "30 días" },
  { id: "month", label: "Este mes" },
  { id: "year", label: "Este año" },
  { id: "custom", label: "Personalizado" },
];

function presetRange(preset: Exclude<Preset, "custom">, today: string): [string, string] {
  switch (preset) {
    case "today":
      return [today, today];
    case "7d":
      return [shiftDate(today, -6), today];
    case "30d":
      return [shiftDate(today, -29), today];
    case "month":
      return [`${today.slice(0, 7)}-01`, today];
    case "year":
      return [`${today.slice(0, 4)}-01-01`, today];
  }
}

export function ReportsPage() {
  const today = limaToday();
  const [preset, setPreset] = useState<Preset>("30d");
  const [custom, setCustom] = useState<[string, string]>([shiftDate(today, -29), today]);
  const [from, to] = preset === "custom" ? custom : presetRange(preset, today);
  const validRange = from <= to;
  const [metric, setMetric] = useState<"quantity" | "revenue">("quantity");

  const query = useQuery({
    queryKey: ["reports", from, to],
    queryFn: () => fetchReportSummary(from, to),
    enabled: validRange,
    placeholderData: keepPreviousData,
  });
  const data = query.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-2xl font-bold text-ink">Reportes</h1>
          {query.isFetching && <Spinner />}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Periodo">
          {PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreset(item.id)}
              aria-pressed={preset === item.id}
              className={clsx(
                "rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors",
                preset === item.id ? "border-primary bg-primary text-primary-foreground" : "border-border text-ink hover:bg-surface",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        {preset === "custom" && (
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm text-muted">
              Desde
              <Input type="date" value={custom[0]} max={today} onChange={(e) => setCustom([e.target.value, custom[1]])} className="mt-1 w-44" />
            </label>
            <label className="text-sm text-muted">
              Hasta
              <Input type="date" value={custom[1]} max={today} onChange={(e) => setCustom([custom[0], e.target.value])} className="mt-1 w-44" />
            </label>
            {!validRange && <p className="text-sm text-status-cancelled">La fecha inicial no puede ser posterior a la final.</p>}
          </div>
        )}
      </div>

      {query.isLoading && (
        <div className="flex justify-center py-24">
          <Spinner />
        </div>
      )}
      {query.isError && !data && <p className="py-24 text-center text-sm text-muted">No se pudieron cargar los reportes. Intenta de nuevo.</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard label="Ventas" value={formatCurrency(data.kpis.current.revenue)} icon={Wallet} current={data.kpis.current.revenue} previous={data.kpis.previous.revenue} />
            <KpiCard label="Pedidos entregados" value={String(data.kpis.current.orders)} icon={ShoppingBag} current={data.kpis.current.orders} previous={data.kpis.previous.orders} />
            <KpiCard label="Ticket promedio" value={formatCurrency(data.kpis.current.avgTicket)} icon={Receipt} current={data.kpis.current.avgTicket} previous={data.kpis.previous.avgTicket} />
            <KpiCard
              label="Cancelaciones"
              value={`${data.kpis.current.cancellationRate}%`}
              icon={CircleSlash}
              current={data.kpis.current.cancellationRate}
              previous={data.kpis.previous.cancellationRate}
              invert
              hint={`${data.kpis.current.cancelled} pedido${data.kpis.current.cancelled === 1 ? "" : "s"}`}
            />
          </div>

          <Panel title={data.range.granularity === "day" ? "Ventas por día" : "Ventas por mes"}>
            <SalesChart data={data} />
          </Panel>

          <div className="grid gap-4 lg:grid-cols-3">
            <Panel
              title="Platos más vendidos"
              subtitle="Top 10"
              className="lg:col-span-2"
              action={
                <div className="flex rounded-lg border border-border p-0.5 text-xs font-semibold" role="group" aria-label="Ordenar por">
                  {(["quantity", "revenue"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMetric(m)}
                      aria-pressed={metric === m}
                      className={clsx("rounded-md px-2.5 py-1", metric === m ? "bg-primary/10 text-primary" : "text-muted hover:text-ink")}
                    >
                      {m === "quantity" ? "Cantidad" : "Ingresos"}
                    </button>
                  ))}
                </div>
              }
            >
              <ProductBars products={[...data.topProducts].sort((a, b) => b[metric] - a[metric])} metric={metric} />
            </Panel>
            <Panel title="Menos vendidos" subtitle="Candidatos a revisar en la carta">
              <BottomProducts products={data.bottomProducts} />
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Ventas por categoría">
              <CategoryChart data={data.byCategory} />
            </Panel>
            <Panel title="Métodos de pago" subtitle="Para cuadrar caja">
              <PaymentChart data={data.paymentMethods} />
            </Panel>
          </div>

          <Panel title="Horas pico" subtitle="Pedidos entregados por día y hora">
            <PeakHoursHeatmap data={data.peakHours} />
          </Panel>

          <p className="text-xs text-muted">
            Solo cuentan los pedidos entregados; los cancelados y reembolsados no suman. Los ingresos por plato y categoría son antes de descuentos por cupón.
          </p>
        </>
      )}
    </div>
  );
}
