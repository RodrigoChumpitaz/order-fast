import { describe, it, expect } from "vitest";
import { availableActionsForStaff } from "./orderTransitions";

describe("availableActionsForStaff", () => {
  it("STAFF puede confirmar y cancelar un pedido pendiente, pero no reembolsarlo", () => {
    const actions = availableActionsForStaff("PENDING", "STAFF");
    expect(actions).toContain("confirm");
    expect(actions).toContain("cancel");
    expect(actions).not.toContain("refund");
  });

  it("ADMIN puede reembolsar un pedido entregado, STAFF no", () => {
    expect(availableActionsForStaff("DELIVERED", "ADMIN")).toContain("refund");
    expect(availableActionsForStaff("DELIVERED", "STAFF")).not.toContain("refund");
  });

  it("solo se puede reembolsar un pedido cancelado si se llegó a cobrar", () => {
    expect(availableActionsForStaff("CANCELLED", "ADMIN", false)).not.toContain("refund");
    expect(availableActionsForStaff("CANCELLED", "ADMIN", true)).toContain("refund");
  });

  it("un pedido reembolsado (estado terminal) no tiene acciones disponibles para nadie", () => {
    expect(availableActionsForStaff("REFUNDED", "ADMIN")).toEqual([]);
    expect(availableActionsForStaff("REFUNDED", "STAFF")).toEqual([]);
  });

  it("CUSTOMER nunca tiene acciones de staff disponibles", () => {
    expect(availableActionsForStaff("PENDING", "CUSTOMER")).toEqual([]);
  });
});
