import { slugify } from "./slugify";

describe("slugify", () => {
  it("convierte a minúsculas y reemplaza espacios por guiones", () => {
    expect(slugify("Bebidas Calientes")).toBe("bebidas-calientes");
  });

  it("elimina tildes y otros signos diacríticos", () => {
    expect(slugify("Café Americano")).toBe("cafe-americano");
    expect(slugify("Piqueos y Botanas")).toBe("piqueos-y-botanas");
  });

  it("elimina guiones al inicio y al final", () => {
    expect(slugify("  -Postres-  ")).toBe("postres");
  });

  it("colapsa caracteres no alfanuméricos consecutivos en un solo guión", () => {
    expect(slugify("Platos Fuertes!!")).toBe("platos-fuertes");
  });
});
