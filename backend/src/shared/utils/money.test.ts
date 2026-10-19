import { round2 } from "./money";

describe("round2", () => {
  it("redondea a 2 decimales", () => {
    expect(round2(19.995)).toBe(20);
    expect(round2(19.994)).toBe(19.99);
  });

  it("no altera valores que ya tienen 2 decimales", () => {
    expect(round2(24.5)).toBe(24.5);
    expect(round2(0)).toBe(0);
  });

  it("maneja correctamente el error de precisión de punto flotante", () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
  });
});
