import { describe, it, expect } from "vitest";
import { cartSubtotal, cartItemCount, type CartLine } from "./cartStore";

const lines: CartLine[] = [
  { productId: "1", name: "Café Americano", price: 6, quantity: 2, stock: null },
  { productId: "2", name: "Capuccino", price: 8.5, quantity: 1, stock: 10 },
];

describe("cartSubtotal", () => {
  it("suma precio por cantidad de cada línea", () => {
    expect(cartSubtotal(lines)).toBe(20.5);
  });

  it("devuelve 0 para un carrito vacío", () => {
    expect(cartSubtotal([])).toBe(0);
  });
});

describe("cartItemCount", () => {
  it("suma las cantidades de todas las líneas", () => {
    expect(cartItemCount(lines)).toBe(3);
  });

  it("devuelve 0 para un carrito vacío", () => {
    expect(cartItemCount([])).toBe(0);
  });
});
