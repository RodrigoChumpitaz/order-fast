import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ClipboardList, Receipt, ShoppingBag, Wallet } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { Spinner } from "@/components/ui/Spinner";
import { formatCurrency } from "@/lib/format";
import { fetchReportSummary, limaToday, shiftDate } from "./api";
import { KpiCard, Panel, ProductBars, SalesChart } from "./charts";
import { VS_YESTERDAY } from "./compare";

// Pantalla inicial del administrador: cómo va el día y la última semana
export function DashboardPage() {
  const { profile } = useAuth();
  const today = limaToday();
  const todayQuery = useQuery({
    queryKey: ["reports", today, today],
    queryFn: () => fetchReportSummary(today, today),
    refetchInterval: 60_000,
  });
  const weekQuery = useQuery({
    queryKey: ["reports", shiftDate(today, -6), today],
    queryFn: () => fetchReportSummary(shiftDate(today, -6), today),
  });

  const longDate = new Date().toLocaleDateString("es-PE", { timeZone: "America/Lima", weekday: "long", day: "numeric", month: "long" });
  const dateLabel = longDate.charAt(0).toUpperCase() + longDate.slice(1);
  const name = profile?.name?.split(" ")[0];

  if (todayQuery.isLoading || weekQuery.isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner />
      </div>
    );
  }
  if (!todayQuery.data || !weekQuery.data) {
    return <p className="py-24 text-center text-sm text-muted">No se pudieron cargar los datos. Intenta de nuevo.</p>;
  }

  const { current, previous } = todayQuery.data.kpis;
  const week = weekQuery.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">{name ? `Hola, ${name}` : "Dashboard"}</h1>
          <p className="text-sm text-muted">{dateLabel}</p>
        </div>
        <Link to="/admin/reportes" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
          Ver reportes completos <ArrowRight size={16} aria-hidden />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Ventas de hoy" value={formatCurrency(current.revenue)} icon={Wallet} current={current.revenue} previous={previous.revenue} compare={VS_YESTERDAY} />
        <KpiCard label="Pedidos entregados" value={String(current.orders)} icon={ShoppingBag} current={current.orders} previous={previous.orders} compare={VS_YESTERDAY} />
        <KpiCard label="Ticket promedio" value={formatCurrency(current.avgTicket)} icon={Receipt} current={current.avgTicket} previous={previous.avgTicket} compare={VS_YESTERDAY} />
        <Link to="/staff/pedidos" className="block rounded-xl transition-shadow hover:shadow-md">
          <KpiCard label="Pedidos en curso" value={String(todayQuery.data.activeOrders)} icon={ClipboardList} hint="Ir a pedidos →" />
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Ventas de los últimos 7 días" subtitle={`Total: ${formatCurrency(week.kpis.current.revenue)} en ${week.kpis.current.orders} pedidos`} className="lg:col-span-2">
          <SalesChart data={week} />
        </Panel>
        <Panel title="Platos más vendidos" subtitle="Últimos 7 días">
          <ProductBars products={week.topProducts.slice(0, 5)} />
        </Panel>
      </div>
    </div>
  );
}
