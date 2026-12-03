import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { apiErrorMessage } from "@/lib/api";
import { formatDiscount } from "@/lib/format";
import { useToastStore } from "@/stores/toastStore";
import type { CouponTemplate, DiscountType } from "@/types";
import { fetchCouponTemplates } from "@/features/account/api";
import {
  createCouponTemplate,
  deleteCouponTemplate,
  fetchLoyaltyConfig,
  updateCouponTemplate,
  updateLoyaltyConfig,
  type CouponTemplateInput,
} from "./api";

const EMPTY_FORM: CouponTemplateInput = {
  name: "",
  pointsCost: 100,
  discountType: "PERCENTAGE",
  discountValue: 10,
  validityDays: 30,
};

export function LoyaltyAdminPage() {
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);

  const configQuery = useQuery({ queryKey: ["loyalty-config"], queryFn: fetchLoyaltyConfig });
  const templatesQuery = useQuery({ queryKey: ["coupon-templates"], queryFn: fetchCouponTemplates });

  // null = sin editar, se muestra la tasa guardada
  const [rateDraft, setRate] = useState<string | null>(null);
  const rate = rateDraft ?? (configQuery.data ? String(configQuery.data.pointsPerCurrencyUnit) : "");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CouponTemplateInput>(EMPTY_FORM);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<CouponTemplate | null>(null);

  const configMutation = useMutation({
    mutationFn: () => updateLoyaltyConfig({ pointsPerCurrencyUnit: Number(rate) }),
    onSuccess: () => {
      showToast("Tasa de puntos actualizada");
      setRate(null);
      queryClient.invalidateQueries({ queryKey: ["loyalty-config"] });
    },
    onError: (error) => showToast(apiErrorMessage(error), "error"),
  });

  function invalidateTemplates() {
    queryClient.invalidateQueries({ queryKey: ["coupon-templates"] });
  }

  const saveMutation = useMutation({
    mutationFn: (input: CouponTemplateInput) =>
      editingId ? updateCouponTemplate(editingId, input) : createCouponTemplate(input),
    onSuccess: () => {
      setModalOpen(false);
      invalidateTemplates();
    },
    onError: (error) => setErrorMessage(apiErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCouponTemplate,
    onSuccess: invalidateTemplates,
    onError: (error) => showToast(apiErrorMessage(error), "error"),
    onSettled: () => setDeleting(null),
  });

  function openCreateModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrorMessage(null);
    setModalOpen(true);
  }

  function openEditModal(template: CouponTemplate) {
    setEditingId(template._id);
    setForm({
      name: template.name,
      pointsCost: template.pointsCost,
      discountType: template.discountType,
      discountValue: template.discountValue,
      validityDays: template.validityDays,
    });
    setErrorMessage(null);
    setModalOpen(true);
  }

  function handleSave() {
    setErrorMessage(null);
    if (!form.name.trim()) {
      setErrorMessage("El campo 'name' es obligatorio.");
      return;
    }
    if (form.discountType === "PERCENTAGE" && form.discountValue > 100) {
      setErrorMessage("El porcentaje de descuento no puede superar 100.");
      return;
    }
    saveMutation.mutate(form);
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold text-ink">Fidelización</h1>

      <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
        <h2 className="font-display text-base font-semibold text-ink">Tasa de acumulación</h2>
        <p className="text-sm text-muted">Puntos que gana el cliente por cada sol del total de un pedido entregado.</p>
        <div className="flex max-w-sm gap-2">
          <Input type="number" min={0} step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} />
          <Button
            onClick={() => configMutation.mutate()}
            disabled={configMutation.isPending || rate === "" || Number(rate) < 0}
          >
            Guardar
          </Button>
        </div>
      </section>

      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold text-ink">Recompensas canjeables</h2>
        <Button onClick={openCreateModal}>
          <Plus size={16} />
          Agregar recompensa
        </Button>
      </div>

      {templatesQuery.isLoading && (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      )}

      {templatesQuery.data && templatesQuery.data.length === 0 && (
        <p className="py-6 text-center text-sm text-muted">Aún no hay recompensas.</p>
      )}

      {templatesQuery.data && templatesQuery.data.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-background text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Nombre</th>
                <th className="px-4 py-3 font-medium">Costo</th>
                <th className="px-4 py-3 font-medium">Beneficio</th>
                <th className="px-4 py-3 font-medium">Vigencia</th>
                <th className="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {templatesQuery.data.map((template) => (
                <tr key={template._id} className="border-t border-border">
                  <td className="px-4 py-3 font-medium text-ink">{template.name}</td>
                  <td className="px-4 py-3 text-muted">{template.pointsCost} pts</td>
                  <td className="px-4 py-3 text-muted">{formatDiscount(template)}</td>
                  <td className="px-4 py-3 text-muted">{template.validityDays} días</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="secondary"
                        aria-label={`Editar ${template.name}`}
                        onClick={() => openEditModal(template)}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        variant="dangerGhost"
                        aria-label={`Eliminar ${template.name}`}
                        onClick={() => setDeleting(template)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Editar recompensa" : "Nueva recompensa"}
      >
        <div className="flex flex-col gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Nombre</label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Costo en puntos</label>
            <Input
              type="number"
              min={1}
              value={form.pointsCost}
              onChange={(e) => setForm({ ...form, pointsCost: Number(e.target.value) })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">Tipo de descuento</label>
              <Select
                value={form.discountType}
                onChange={(e) => setForm({ ...form, discountType: e.target.value as DiscountType })}
              >
                <option value="PERCENTAGE">Porcentaje</option>
                <option value="FIXED_AMOUNT">Monto fijo (S/)</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">Valor</label>
              <Input
                type="number"
                min={0}
                value={form.discountValue}
                onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Días de vigencia del cupón</label>
            <Input
              type="number"
              min={1}
              value={form.validityDays}
              onChange={(e) => setForm({ ...form, validityDays: Number(e.target.value) })}
            />
          </div>
          {errorMessage && <p className="text-sm text-status-cancelled">{errorMessage}</p>}
          <Button onClick={handleSave} disabled={saveMutation.isPending} className="w-full">
            {editingId ? "Guardar cambios" : "Crear recompensa"}
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Eliminar recompensa"
        confirmLabel="Eliminar"
        loading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting._id)}
        onClose={() => setDeleting(null)}
      >
        <strong className="text-ink">{deleting?.name}</strong> ya no se podrá canjear. Los cupones que tus clientes ya
        canjearon siguen siendo suyos.
      </ConfirmDialog>
    </div>
  );
}
