import { create } from "zustand";

const STORAGE_KEY = "orderfast-favorites";

function getInitialFavorites(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (Array.isArray(stored)) return stored.filter((id) => typeof id === "string");
  } catch {}
  return [];
}

interface FavoritesState {
  productIds: string[];
  toggleFavorite: (productId: string) => void;
}

// Los favoritos se guardan solo en este navegador: así también sirven para invitados
export const useFavoritesStore = create<FavoritesState>((set, get) => ({
  productIds: getInitialFavorites(),
  toggleFavorite: (productId) => {
    const current = get().productIds;
    const next = current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
    set({ productIds: next });
  },
}));
