import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchCategories, fetchProducts } from "./api";
import { ProductCard } from "./ProductCard";
import { ProductImage } from "./ProductImage";
import { OrderTypeSelector } from "./OrderTypeSelector";
import { Spinner } from "@/components/ui/Spinner";
import { discountPercent } from "@/lib/format";
import { useFavoritesStore } from "@/stores/favoritesStore";
import type { Product } from "@/types";

const ALL = "all";
const PROMOS = "promos";

const isOnPromo = (product: Product) => product.isPromo || discountPercent(product) > 0;

function categoryIdOf(product: Product): string {
  return typeof product.category === "object" ? product.category._id : product.category;
}

export function MenuPage() {
  const [activeTab, setActiveTab] = useState(ALL);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const favoriteIds = useFavoritesStore((state) => state.productIds);

  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const productsQuery = useQuery({ queryKey: ["products", undefined], queryFn: () => fetchProducts() });

  const categories = categoriesQuery.data ?? [];
  const categoryOrder = new Map(categories.map((category, index) => [category._id, index]));
  const rank = (product: Product) =>
    product.isPromo ? -1 : (categoryOrder.get(categoryIdOf(product)) ?? categories.length);
  const position = (product: Product) => product.order ?? Number.MAX_SAFE_INTEGER;
  // La API ya los entrega por nombre y sort es estable: primero los que tienen posición, luego promos y categorías
  const products = [...(productsQuery.data ?? [])].sort((a, b) => position(a) - position(b) || rank(a) - rank(b));

  const tabs = [
    { id: ALL, label: "Carta", imageUrl: "", products },
    { id: PROMOS, label: "Promociones", imageUrl: "", products: products.filter(isOnPromo) },
    ...categories.map((category) => ({
      id: category._id,
      label: category.name,
      imageUrl: category.imageUrl,
      products: products.filter((product) => categoryIdOf(product) === category._id),
    })),
  ].filter((tab) => tab.id !== PROMOS || tab.products.length > 0);

  // Sin imagen propia, la pestaña se ilustra con un producto suyo, sin repetir foto mientras haya otra disponible
  const usedImages = new Set<string>();
  const tabImages = new Map(
    tabs.map((tab) => {
      if (tab.imageUrl) return [tab.id, tab.imageUrl];
      const images = tab.products.map((product) => product.imageUrl).filter(Boolean);
      const image = images.find((url) => !usedImages.has(url)) ?? images[0] ?? "";
      usedImages.add(image);
      return [tab.id, image];
    }),
  );

  const current = tabs.find((tab) => tab.id === activeTab) ?? tabs[0];
  const visibleProducts = onlyFavorites
    ? current.products.filter((product) => favoriteIds.includes(product._id))
    : current.products;

  return (
    <div className="flex flex-col gap-5">
      <OrderTypeSelector />

      <nav aria-label="Categorías" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
        <div className="mx-auto flex w-max gap-6 sm:gap-12">
          {tabs.map((tab) => {
            const active = tab.id === current.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={active}
                className={`relative flex cursor-pointer flex-col items-center gap-1.5 whitespace-nowrap border-b-4 px-1 pb-2 font-display text-base font-medium transition-colors ${
                  active ? "border-primary text-primary" : "border-transparent text-ink hover:text-primary"
                }`}
              >
                <ProductImage
                  imageUrl={tabImages.get(tab.id) ?? ""}
                  alt=""
                  className="h-14 w-14 rounded-full"
                />
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="flex items-baseline gap-5">
        <h1 className="font-display text-3xl font-medium text-ink">{current.label}</h1>
        {current.id !== ALL && (
          <button onClick={() => setActiveTab(ALL)} className="cursor-pointer text-sm text-primary hover:underline">
            Ver todo
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2.5">
        {[
          { label: "Todos", value: false },
          { label: "Mis favoritos", value: true },
        ].map((filter) => (
          <button
            key={filter.label}
            onClick={() => setOnlyFavorites(filter.value)}
            aria-pressed={onlyFavorites === filter.value}
            className={`cursor-pointer rounded-lg border px-5 py-2.5 text-sm font-medium transition-colors ${
              onlyFavorites === filter.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-ink bg-surface text-ink hover:border-primary hover:text-primary"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {productsQuery.isLoading && (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      )}

      {productsQuery.data && visibleProducts.length === 0 && (
        <p className="py-12 text-center text-sm text-muted">
          {onlyFavorites
            ? "No tienes favoritos aquí. Toca el corazón de un producto para guardarlo."
            : "Todavía no hay productos en esta categoría."}
        </p>
      )}

      <div className="grid grid-cols-2 gap-x-3 gap-y-7 pt-3 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {visibleProducts.map((product) => (
          <ProductCard key={product._id} product={product} />
        ))}
      </div>
    </div>
  );
}
