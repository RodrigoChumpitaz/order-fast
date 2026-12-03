import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { useCartStore, cartSubtotal } from "@/stores/cartStore";
import { estimateDiscount, formatCurrency, formatDiscount, toTitleCase } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PhoneField } from "@/components/ui/PhoneField";
import { api, apiErrorMessage, type ApiSuccess } from "@/lib/api";
import type { Table } from "@/types";
import { createOrder, type CreateOrderPayload } from "./api";
import { ORDER_SENT_MS, OrderSending } from "./OrderSending";
import { fetchWaitEstimate } from "@/features/orders/api";
import { Clock } from "lucide-react";
import { useToastStore } from "@/stores/toastStore";
import { saveOrderToken } from "@/lib/orderAccess";
import { Select } from "@/components/ui/Select";
import { DniLookup } from "@/features/identity/DniLookup";
import { fetchMyCoupons, updateMyProfile } from "@/features/account/api";
import { PrivacyLink } from "@/features/legal/PrivacyLink";

export function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const mesa = searchParams.get("mesa");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session, profile, refreshProfile } = useAuth();
  const isCustomer = !!session && profile?.role === "CUSTOMER";

  const lines = useCartStore((state) => state.lines);
  const clearCart = useCartStore((state) => state.clear);
  const subtotal = cartSubtotal(lines);

  const showToast = useToastStore((state) => state.showToast);

  const [guestName, setGuestName] = useState("");
  // null = sin editar: con cuenta se muestra el teléfono guardado en el perfil
  const [phoneDraft, setPhone] = useState<string | null>(null);
  const savedPhone = profile?.phone ?? "";
  const phone = phoneDraft ?? savedPhone;
  const phoneChanged = isCustomer && phone !== savedPhone;
  const [notes, setNotes] = useState("");
  const [couponCode, setCouponCode] = useState("");

  const couponsQuery = useQuery({ queryKey: ["my-coupons"], queryFn: fetchMyCoupons, enabled: isCustomer });
  const availableCoupons = (couponsQuery.data ?? []).filter((coupon) => coupon.status === "AVAILABLE");
  const selectedCoupon = availableCoupons.find((coupon) => coupon.uniqueCode === couponCode);
  const discount = selectedCoupon ? estimateDiscount(subtotal, selectedCoupon.template) : 0;

  const tableQuery = useQuery({
    queryKey: ["table", mesa],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccess<Table>>(`/tables/${mesa}`);
      return data.data;
    },
    enabled: !!mesa,
  });

  const waitEstimateQuery = useQuery({
    queryKey: ["wait-estimate"],
    queryFn: fetchWaitEstimate,
    refetchInterval: 20_000,
  });

  const mutation = useMutation({
    // El teléfono de un cliente con cuenta va en su perfil, de donde lo lee el panel del personal
    mutationFn: async (payload: CreateOrderPayload) => {
      if (phoneChanged) await updateMyProfile({ phone });
      return createOrder(payload);
    },
    onSuccess: (order) => {
      if (order.guestAccessToken) saveOrderToken(order._id, order.guestAccessToken);
      clearCart();
      if (phoneChanged) void refreshProfile();
      if (couponCode) queryClient.invalidateQueries({ queryKey: ["my-coupons"] });
      // "replace": al volver atrás no se regresa a un checkout ya vacío
      setTimeout(() => navigate(`/pedido/${order._id}`, { replace: true }), ORDER_SENT_MS);
    },
    onError: (error) => showToast(apiErrorMessage(error), "error"),
  });

  function handleSubmit() {
    if (lines.length === 0) return;
    if (!session && guestName.trim().length === 0) {
      showToast("Ingresa tu nombre para continuar.", "error");
      return;
    }
    mutation.mutate({
      type: mesa ? "DINE_IN" : "TAKEAWAY",
      table: mesa ?? undefined,
      items: lines.map((line) => ({ product: line.productId, quantity: line.quantity })),
      notes: notes || undefined,
      guestName: session ? undefined : guestName,
      guestPhone: session ? undefined : phone || undefined,
      couponCode: isCustomer && couponCode ? couponCode : undefined,
    });
  }

  // Va antes que el carrito vacío: al crearse el pedido el carrito se limpia
  const sending = mutation.isPending || mutation.isSuccess;
  if (lines.length === 0 && !sending) {
    return <p className="py-24 text-center text-sm text-muted">Tu carrito está vacío.</p>;
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6">
      {sending && <OrderSending orderId={mutation.data?._id ?? null} />}

      <h1 className="font-display text-2xl font-bold text-ink">Confirmar pedido</h1>

      <div className="rounded-xl border border-border bg-surface p-4">
        <p className="text-sm font-medium text-ink">
          {mesa ? `Para la Mesa ${tableQuery.data?.number ?? ""}` : "Para recoger"}
        </p>
        <div className="mt-3 flex flex-col gap-1">
          {lines.map((line) => (
            <div key={line.productId} className="flex justify-between text-sm text-muted">
              <span>
                {line.quantity}× {line.name}
              </span>
              <span>{formatCurrency(line.price * line.quantity)}</span>
            </div>
          ))}
        </div>
        {discount > 0 && (
          <div className="mt-3 flex justify-between border-t border-border pt-3 text-sm text-muted">
            <span>Descuento ({selectedCoupon?.template.name})</span>
            <span>−{formatCurrency(discount)}</span>
          </div>
        )}
        <div className="mt-3 flex justify-between border-t border-border pt-3 font-semibold text-ink">
          <span>Total</span>
          <span>{formatCurrency(subtotal - discount)}</span>
        </div>
      </div>

      {(!session || isCustomer) && (
        <div className="flex flex-col gap-3">
          {!session && (
            <>
              <DniLookup onFound={(record) => setGuestName(toTitleCase(record.fullName))} />
              <div>
                <label className="mb-1 block text-sm font-medium text-ink">Nombre</label>
                <Input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Tu nombre" />
              </div>
            </>
          )}
          <PhoneField value={phone} onChange={setPhone} />
          <p className="text-xs text-muted">
            {session
              ? "Lo usamos para atender tu pedido y queda guardado en tu cuenta."
              : "Usamos tu nombre y teléfono para atender tu pedido."}{" "}
            <PrivacyLink />
          </p>
        </div>
      )}

      {isCustomer && availableCoupons.length > 0 && (
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Cupón de descuento</label>
          <Select value={couponCode} onChange={(e) => setCouponCode(e.target.value)}>
            <option value="">Sin cupón</option>
            {availableCoupons.map((coupon) => (
              <option key={coupon._id} value={coupon.uniqueCode}>
                {coupon.template.name} · {formatDiscount(coupon.template)}
              </option>
            ))}
          </Select>
        </div>
      )}

      <div>
        <label className="mb-1 block text-sm font-medium text-ink">Notas (opcional)</label>
        <Input
          maxLength={300}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ej. sin azúcar"
        />
      </div>

      {waitEstimateQuery.data && (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-3 text-sm text-ink">
          <Clock size={16} className="text-primary" />
          {waitEstimateQuery.data.activeOrders > 0 ? (
            <span>
              Tiempo estimado de espera: <b>~{waitEstimateQuery.data.estimatedMinutes} min</b> ({waitEstimateQuery.data.activeOrders}{" "}
              pedido{waitEstimateQuery.data.activeOrders === 1 ? "" : "s"} en preparación)
            </span>
          ) : (
            <span>No hay pedidos en preparación en este momento, tu pedido debería salir pronto.</span>
          )}
        </div>
      )}

      <Button onClick={handleSubmit} disabled={sending} className="w-full">
        Confirmar pedido
      </Button>
    </div>
  );
}
