import { describe, it, expect } from "vitest";
import { formatCurrency, getOrderProgress } from "./format";

describe("formatCurrency", () => {
  it("formatea un monto como soles peruanos", () => {
    expect(formatCurrency(24.5)).toContain("24.50");
    expect(formatCurrency(0)).toContain("0.00");
  });
});

describe("getOrderProgress", () => {
  it("el progreso aumenta a medida que avanza el pedido", () => {
    expect(getOrderProgress("PENDING")).toBeLessThan(getOrderProgress("CONFIRMED"));
    expect(getOrderProgress("CONFIRMED")).toBeLessThan(getOrderProgress("PREPARING"));
    expect(getOrderProgress("PREPARING")).toBeLessThan(getOrderProgress("READY"));
    expect(getOrderProgress("READY")).toBeLessThan(getOrderProgress("DELIVERED"));
  });

  it("DELIVERED, CANCELLED y REFUNDED están al 100%", () => {
    expect(getOrderProgress("DELIVERED")).toBe(100);
    expect(getOrderProgress("CANCELLED")).toBe(100);
    expect(getOrderProgress("REFUNDED")).toBe(100);
  });
});
