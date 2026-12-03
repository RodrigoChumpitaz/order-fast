import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { fetchCategories, fetchProducts } from "@/features/catalog/api";
import { createProduct, deleteProduct, updateProduct, uploadImage, type ProductInput } from "./api";
import { AvailabilityToggle } from "./AvailabilityToggle";
import { ImageField, type PendingImage } from "./ImageField";
import { ProductImage } from "@/features/catalog/ProductImage";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { apiErrorMessage } from "@/lib/api";
import { useToastStore } from "@/stores/toastStore";
import { formatCurrency } from "@/lib/format";
import type { Category, Product } from "@/types";

const EMPTY_FORM: ProductInput = {
  name: "",
  description: "",
  price: 0,
  compareAtPrice: null,
  isPromo: false,
  order: null,
  imageUrl: "",
  category: "",
  stock: null,
};

export function ProductsAdminPage() {
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const productsQuery = useQuery({ queryKey: ["products", undefined], queryFn: () => fetchProducts() });
  const categoryNameById = new Map(categoriesQuery.data?.map((category) => [category._id, category.name]));

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductInput>(EMPTY_FORM);
  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  function replacePendingImage(next: PendingImage | null) {
    if (pendingImage) URL.revokeObjectURL(pendingImage.previewUrl);
    setPendingImage(next);
  }

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["products"] });
  }

  const saveMutation = useMutation({
    mutationFn: async (input: ProductInput) => {
      let product = input;
      if (pendingImage) {
        product = { ...input, imageUrl: await uploadImage(pendingImage.blob) };
        // Si falla el guardado, al reintentar se usa la imagen que ya se subió
        setForm(product);
        replacePendingImage(null);
      }
      return editingId ? updateProduct(editingId, product) : createProduct(product);
    },
    onSuccess: () => {
      setModalOpen(false);
      invalidate();
    },
    onError: (error) => setErrorMessage(apiErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProduct,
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

  function openEditModal(product: Product) {
    setEditingId(product._id);
    const categoryId = typeof product.category === "object" ? product.category._id : product.category;
    setForm({
      name: product.name,
      description: product.description,
      price: product.price,
      compareAtPrice: product.compareAtPrice,
      isPromo: product.isPromo,
      order: product.order,
      imageUrl: product.imageUrl,
      category: categoryId,
      stock: product.stock,
    });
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
    if (!form.category) {
      setErrorMessage("El campo 'category' es obligatorio.");
      return;
    }
    saveMutation.mutate(form);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-ink">Productos</h1>
        <Button onClick={openCreateModal}>
          <Plus size={16} />
          Agregar producto
        </Button>
      </div>

      {productsQuery.isLoading && (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      )}

      {productsQuery.data && productsQuery.data.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-background text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Nombre</th>
                <th className="px-4 py-3 font-medium">Categoría</th>
                <th className="px-4 py-3 font-medium">Precio</th>
                <th className="px-4 py-3 font-medium">Stock</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {productsQuery.data.map((product) => {
                const categoryId = typeof product.category === "object" ? product.category._id : product.category;
                const categoryName =
                  typeof product.category === "object" ? product.category.name : categoryNameById.get(categoryId);
                return (
                  <tr key={product._id} className="border-t border-border">
                    <td className="px-4 py-3 font-medium text-ink">
                      <div className="flex items-center gap-3">
                        <ProductImage imageUrl={product.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg" />
                        <span>
                          {product.name}
                          {product.isPromo && <span className="block text-xs text-primary">Promo del día</span>}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted">{categoryName ?? "—"}</td>
                    <td className="px-4 py-3 text-muted">{formatCurrency(product.price)}</td>
                    <td className="px-4 py-3 text-muted">{product.stock ?? "Ilimitado"}</td>
                    <td className="px-4 py-3">
                      <AvailabilityToggle product={product} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="secondary"
                          aria-label={`Editar ${product.name}`}
                          onClick={() => openEditModal(product)}
                        >
                          <Pencil size={14} />
                        </Button>
                        <Button
                          variant="dangerGhost"
                          aria-label={`Eliminar ${product.name}`}
                          onClick={() => setDeleting(product)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? "Editar producto" : "Nuevo producto"}>
        <div className="flex flex-col gap-3">
          <ImageField
            imageUrl={form.imageUrl ?? ""}
            pending={pendingImage}
            onPick={replacePendingImage}
            onUrlChange={(imageUrl) => {
              replacePendingImage(null);
              setForm({ ...form, imageUrl });
            }}
          />
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Nombre</label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Categoría</label>
            <select
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-primary"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              <option value="">Selecciona una categoría</option>
              {categoriesQuery.data?.map((category: Category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">Precio</label>
              <Input
                type="number"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">Precio anterior</label>
              <Input
                type="number"
                placeholder="Sin rebaja"
                value={form.compareAtPrice ?? ""}
                onChange={(e) =>
                  setForm({ ...form, compareAtPrice: e.target.value === "" ? null : Number(e.target.value) })
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">Stock</label>
              <Input
                type="number"
                placeholder="Ilimitado"
                value={form.stock ?? ""}
                onChange={(e) => setForm({ ...form, stock: e.target.value === "" ? null : Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">Posición en la carta</label>
              <Input
                type="number"
                min={1}
                placeholder="Automática"
                value={form.order ?? ""}
                onChange={(e) => setForm({ ...form, order: e.target.value === "" ? null : Number(e.target.value) })}
              />
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={form.isPromo ?? false}
              onChange={(e) => setForm({ ...form, isPromo: e.target.checked })}
            />
            Destacar como "Promo del día"
          </label>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Descripción (opcional)</label>
            <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          {errorMessage && <p className="text-sm text-status-cancelled">{errorMessage}</p>}
          <Button onClick={handleSave} disabled={saveMutation.isPending} className="w-full">
            {editingId ? "Guardar cambios" : "Crear producto"}
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Eliminar producto"
        confirmLabel="Eliminar"
        loading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting._id)}
        onClose={() => setDeleting(null)}
      >
        <strong className="text-ink">{deleting?.name}</strong> dejará de aparecer en la carta. Los pedidos que ya lo
        incluyen no cambian.
      </ConfirmDialog>
    </div>
  );
}
