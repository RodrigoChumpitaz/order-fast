import { beforeEach, describe, expect, it, vi } from "vitest";
import { getOrderToken, orderTokenHeaders, saveOrderToken } from "./orderAccess";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
    clear: () => data.clear(),
    key: (index) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
  };
}

describe("orderAccess", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
  });

  it("guarda y recupera la credencial de un pedido", () => {
    saveOrderToken("pedido-1", "token-1");
    expect(getOrderToken("pedido-1")).toBe("token-1");
    expect(orderTokenHeaders("pedido-1")).toEqual({ "X-Order-Token": "token-1" });
  });

  it("no envía header cuando el navegador no tiene la credencial", () => {
    expect(orderTokenHeaders("pedido-desconocido")).toEqual({});
  });

  it("conserva solo las 20 credenciales más recientes", () => {
    for (let i = 0; i < 25; i++) saveOrderToken(`pedido-${i}`, `token-${i}`);
    expect(getOrderToken("pedido-0")).toBeUndefined();
    expect(getOrderToken("pedido-24")).toBe("token-24");
    expect(getOrderToken("pedido-5")).toBe("token-5");
  });

  it("funciona sin almacenamiento disponible", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("bloqueado");
      },
    });
    expect(() => saveOrderToken("pedido-1", "token-1")).not.toThrow();
    expect(getOrderToken("pedido-1")).toBeUndefined();
  });
});
