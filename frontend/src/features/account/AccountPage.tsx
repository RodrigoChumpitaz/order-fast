import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Gift, Ticket } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PhoneField } from "@/components/ui/PhoneField";
import { Spinner } from "@/components/ui/Spinner";
import { apiErrorMessage } from "@/lib/api";
import { formatDateTime, formatDiscount, toTitleCase } from "@/lib/format";
import { useToastStore } from "@/stores/toastStore";
import { DniLookup } from "@/features/identity/DniLookup";
import { MyOrders } from "./MyOrders";
import type { CouponStatus, PointsMovementType } from "@/types";
import {
  fetchCouponTemplates,
  fetchMyCoupons,
  fetchPointsBalance,
  fetchPointsHistory,
  redeemCoupon,
  updateMyProfile,
} from "./api";

const MOVEMENT_LABEL: Record<PointsMovementType, string> = {
  PURCHASE_ACCRUAL: "Compra",
  COUPON_REDEMPTION: "Canje",
  ADMIN_ADJUSTMENT: "Ajuste",
};

const COUPON_STATUS_LABEL: Record<CouponStatus, string> = {
  AVAILABLE: "Disponible",
  USED: "Usado",
  EXPIRED: "Vencido",
};

const SECTION_CLASS = "flex flex-col gap-3 rounded-xl border border-border bg-surface p-4";

export function AccountPage() {
  const { profile, refreshProfile } = useAuth();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  // null = sin editar, se muestra lo guardado
  const [nameDraft, setName] = useState<string | null>(null);
  const [phoneDraft, setPhone] = useState<string | null>(null);
  const name = nameDraft ?? profile?.name ?? "";
  const phone = phoneDraft ?? profile?.phone ?? "";
  const hasChanges = name.trim() !== (profile?.name ?? "") || phone !== (profile?.phone ?? "");

  const balanceQuery = useQuery({ queryKey: ["points-balance"], queryFn: fetchPointsBalance });
  const historyQuery = useQuery({ queryKey: ["points-history"], queryFn: fetchPointsHistory });
  const templatesQuery = useQuery({ queryKey: ["coupon-templates"], queryFn: fetchCouponTemplates });
  const couponsQuery = useQuery({ queryKey: ["my-coupons"], queryFn: fetchMyCoupons });

  const profileMutation = useMutation({
    mutationFn: () => updateMyProfile({ name: name.trim(), phone }),
    onSuccess: async () => {
      await refreshProfile();
      setName(null);
      setPhone(null);
      showToast("Datos guardados");
    },
    onError: (error) => showToast(apiErrorMessage(error), "error"),
  });

  const redeemMutation = useMutation({
    mutationFn: redeemCoupon,
    onSuccess: (coupon) => {
      showToast(`Cupón canjeado: ${coupon.uniqueCode}`);
      queryClient.invalidateQueries({ queryKey: ["points-balance"] });
      queryClient.invalidateQueries({ queryKey: ["points-history"] });
      queryClient.invalidateQueries({ queryKey: ["my-coupons"] });
    },
    onError: (error) => showToast(apiErrorMessage(error), "error"),
  });

  const balance = balanceQuery.data ?? 0;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="font-display text-2xl font-bold text-ink">Mi cuenta</h1>

      <section className={SECTION_CLASS}>
        <h2 className="font-display text-base font-semibold text-ink">Mis pedidos</h2>
        <MyOrders />
      </section>

      <section className={SECTION_CLASS}>
        <h2 className="font-display text-base font-semibold text-ink">Mis datos</h2>
        <p className="text-sm text-muted">{profile?.email}</p>
        <DniLookup onFound={(record) => setName(toTitleCase(record.fullName))} />
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Nombre</label>
          <Input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" />
        </div>
        <PhoneField value={phone} onChange={setPhone} />
        <Button
          onClick={() => profileMutation.mutate()}
          disabled={profileMutation.isPending || !hasChanges}
        >
          {profileMutation.isPending ? "Guardando..." : "Guardar datos"}
        </Button>
      </section>

      <section className={SECTION_CLASS}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-ink">Mis puntos</h2>
          <span className="font-display text-2xl font-bold text-primary">
            {balanceQuery.isLoading ? <Spinner /> : balance}
          </span>
        </div>
        {historyQuery.data && historyQuery.data.length === 0 && (
          <p className="text-sm text-muted">Aún no tienes movimientos. Ganas puntos cada vez que se entrega un pedido tuyo.</p>
        )}
        {historyQuery.data && historyQuery.data.length > 0 && (
          <div className="flex flex-col divide-y divide-border">
            {historyQuery.data.map((movement) => (
              <div key={movement._id} className="flex items-center justify-between py-2 text-sm">
                <div>
                  <p className="text-ink">{movement.description || MOVEMENT_LABEL[movement.type]}</p>
                  <p className="text-xs text-muted">{formatDateTime(movement.createdAt)}</p>
                </div>
                <span className={movement.amount >= 0 ? "font-semibold text-status-delivered" : "font-semibold text-status-cancelled"}>
                  {movement.amount >= 0 ? `+${movement.amount}` : movement.amount}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className={SECTION_CLASS}>
        <h2 className="font-display text-base font-semibold text-ink">Canjear puntos</h2>
        {templatesQuery.data && templatesQuery.data.length === 0 && (
          <p className="text-sm text-muted">Por ahora no hay recompensas disponibles.</p>
        )}
        {templatesQuery.data?.map((template) => (
          <div key={template._id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
            <div className="flex items-center gap-3">
              <Gift size={18} className="text-primary" />
              <div>
                <p className="text-sm font-medium text-ink">{template.name}</p>
                <p className="text-xs text-muted">
                  {formatDiscount(template)} · válido {template.validityDays} días
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              disabled={balance < template.pointsCost || redeemMutation.isPending}
              onClick={() => redeemMutation.mutate(template._id)}
            >
              {template.pointsCost} pts
            </Button>
          </div>
        ))}
      </section>

      <section className={SECTION_CLASS}>
        <h2 className="font-display text-base font-semibold text-ink">Mis cupones</h2>
        {couponsQuery.data && couponsQuery.data.length === 0 && (
          <p className="text-sm text-muted">No tienes cupones todavía.</p>
        )}
        {couponsQuery.data?.map((coupon) => (
          <div key={coupon._id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
            <div className="flex items-center gap-3">
              <Ticket size={18} className="text-primary" />
              <div>
                <p className="text-sm font-medium text-ink">{coupon.template.name}</p>
                <p className="text-xs text-muted">
                  Código {coupon.uniqueCode} · vence {formatDateTime(coupon.expiresAt)}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-muted">{COUPON_STATUS_LABEL[coupon.status]}</span>
          </div>
        ))}
        {couponsQuery.data?.some((coupon) => coupon.status === "AVAILABLE") && (
          <p className="text-xs text-muted">Puedes aplicar tus cupones disponibles al confirmar tu próximo pedido.</p>
        )}
      </section>
    </div>
  );
}
