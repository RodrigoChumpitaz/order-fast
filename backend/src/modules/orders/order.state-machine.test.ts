import { validateTransition, canCancel, isTerminal, getProgress } from "./order.state-machine";
import { BusinessRuleError } from "../../shared/errors/AppError";

describe("order.state-machine", () => {
  describe("validateTransition", () => {
    it("permite confirmar un pedido pendiente", () => {
      expect(validateTransition("PENDING", "confirm")).toBe("CONFIRMED");
    });

    it("permite la cadena completa confirm -> prepare -> markReady -> deliver", () => {
      expect(validateTransition("PENDING", "confirm")).toBe("CONFIRMED");
      expect(validateTransition("CONFIRMED", "prepare")).toBe("PREPARING");
      expect(validateTransition("PREPARING", "markReady")).toBe("READY");
      expect(validateTransition("READY", "deliver")).toBe("DELIVERED");
    });

    it("rechaza una acción no permitida para el estado actual", () => {
      expect(() => validateTransition("PENDING", "deliver")).toThrow(BusinessRuleError);
    });

    it("rechaza cualquier acción sobre un pedido reembolsado (estado terminal)", () => {
      expect(() => validateTransition("REFUNDED", "confirm")).toThrow(BusinessRuleError);
    });

    it("permite reembolsar un pedido entregado o cancelado", () => {
      expect(validateTransition("DELIVERED", "refund")).toBe("REFUNDED");
      expect(validateTransition("CANCELLED", "refund")).toBe("REFUNDED");
    });
  });

  describe("canCancel", () => {
    it("permite cancelar en PENDING, CONFIRMED y PREPARING", () => {
      expect(canCancel("PENDING")).toBe(true);
      expect(canCancel("CONFIRMED")).toBe(true);
      expect(canCancel("PREPARING")).toBe(true);
    });

    it("no permite cancelar READY, DELIVERED, CANCELLED ni REFUNDED", () => {
      expect(canCancel("READY")).toBe(false);
      expect(canCancel("DELIVERED")).toBe(false);
      expect(canCancel("CANCELLED")).toBe(false);
      expect(canCancel("REFUNDED")).toBe(false);
    });
  });

  describe("isTerminal", () => {
    it("REFUNDED es el único estado sin transiciones salientes", () => {
      expect(isTerminal("REFUNDED")).toBe(true);
      expect(isTerminal("PENDING")).toBe(false);
      expect(isTerminal("DELIVERED")).toBe(false);
    });
  });

  describe("getProgress", () => {
    it("devuelve un progreso creciente a medida que avanza el pedido", () => {
      expect(getProgress("PENDING")).toBeLessThan(getProgress("CONFIRMED"));
      expect(getProgress("CONFIRMED")).toBeLessThan(getProgress("PREPARING"));
      expect(getProgress("PREPARING")).toBeLessThan(getProgress("READY"));
      expect(getProgress("READY")).toBeLessThan(getProgress("DELIVERED"));
      expect(getProgress("DELIVERED")).toBe(100);
    });
  });
});
