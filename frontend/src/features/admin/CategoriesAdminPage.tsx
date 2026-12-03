import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { fetchCategories } from "@/features/catalog/api";
import { createCategory, deleteCategory, updateCategory, uploadImage, type CategoryInput } from "./api";
import { ImageField, type PendingImage } from "./ImageField";
import { ProductImage } from "@/features/catalog/ProductImage";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { apiErrorMessage } from "@/lib/api";
import { useToastStore } from "@/stores/toastStore";
import type { Category } from "@/types";

const EMPTY_FORM: CategoryInput = { name: "", order: 0, imageUrl: "" };

export function CategoriesAdminPage() {
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CategoryInput>(EMPTY_FORM);
  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);

  function replacePendingImage(next: PendingImage | null) {
    if (pendingImage) URL.revokeObjectURL(pendingImage.previewUrl);
    setPendingImage(next);
  }

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["categories"] });
  }

  const saveMutation = useMutation({
    mutationFn: async (input: CategoryInput) => {
      let category = input;
      if (pendingImage) {
        category = { ...input, imageUrl: await uploadImage(pendingImage.blob) };
        // Si falla el guardado, al reintentar se usa la imagen que ya se subió
        setForm(category);
        replacePendingImage(null);
      }
      return editingId ? updateCategory(editingId, category) : createCategory(category);
    },
    onSuccess: () => {
      setModalOpen(false);
      invalidate();
    },
    onError: (error) => setErrorMessage(apiErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCategory,
    onSuccess: invalidate,
    onError: (error) => showToast(apiErrorMessage(error), "error"),
    onSettled: () => setDeleting(null),
  });

  function openCreateModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    replacePendingImage(null);
    setErrorMessage(null);
    setModalOpen(true);
  }

  function openEditModal(category: Category) {
    setEditingId(category._id);
    setForm({ name: category.name, order: category.order, imageUrl: category.imageUrl });
    replacePendingImage(null);
    setErrorMessage(null);
    setModalOpen(true);
  }

  function handleSave() {
    setErrorMessage(null);
    if (!form.name.trim()) {
      setErrorMessage("El campo 'name' es obligatorio.");
      return;
    }
    saveMutation.mutate(form);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-ink">Categorías</h1>
        <Button onClick={openCreateModal}>
          <Plus size={16} />
          Agregar categoría
        </Button>
      </div>

      {categoriesQuery.isLoading && (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      )}

      {categoriesQuery.data && categoriesQuery.data.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-background text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Nombre</th>
                <th className="px-4 py-3 font-medium">Orden</th>
                <th className="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {categoriesQuery.data.map((category) => (
                <tr key={category._id} className="border-t border-border">
                  <td className="px-4 py-3 font-medium text-ink">
                    <div className="flex items-center gap-3">
                      <ProductImage imageUrl={category.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-full" />
                      {category.name}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted">{category.order}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="secondary"
                        aria-label={`Editar ${category.name}`}
                        onClick={() => openEditModal(category)}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        variant="dangerGhost"
                        aria-label={`Eliminar ${category.name}`}
                        onClick={() => setDeleting(category)}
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? "Editar categoría" : "Nueva categoría"}>
        <div className="flex flex-col gap-3">
          <ImageField
            imageUrl={form.imageUrl ?? ""}
            pending={pendingImage}
            onPick={replacePendingImage}
            onUrlChange={(imageUrl) => {
              replacePendingImage(null);
              setForm({ ...form, imageUrl });
            }}
            hint="Se ve en un círculo sobre el nombre. Sin foto, se usa la de uno de sus productos."
          />
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Nombre</label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Orden</label>
            <Input
              type="number"
              value={form.order ?? 0}
              onChange={(e) => setForm({ ...form, order: Number(e.target.value) })}
            />
          </div>
          {errorMessage && <p className="text-sm text-status-cancelled">{errorMessage}</p>}
          <Button onClick={handleSave} disabled={saveMutation.isPending} className="w-full">
            {editingId ? "Guardar cambios" : "Crear categoría"}
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Eliminar categoría"
        confirmLabel="Eliminar"
        loading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting._id)}
        onClose={() => setDeleting(null)}
      >
        <strong className="text-ink">{deleting?.name}</strong> dejará de aparecer en la carta. Sus productos no se
        borran: seguirán en "Carta". Si la creas otra vez con el mismo nombre, la recuperas.
      </ConfirmDialog>
    </div>
  );
}
