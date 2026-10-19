import { z } from "zod";
import { formatZodError } from "./zodError";

function getZodError(schema: z.ZodTypeAny, value: unknown): z.ZodError {
  const result = schema.safeParse(value);
  if (result.success) throw new Error("se esperaba que la validación fallara");
  return result.error;
}

describe("formatZodError", () => {
  it("da un mensaje simple en español para un campo obligatorio faltante", () => {
    const schema = z.object({ name: z.string().min(1) });
    const [error] = formatZodError(getZodError(schema, {}));
    expect(error.campo).toBe("name");
    expect(error.mensaje).toBe("El campo 'name' es obligatorio.");
  });

  it("da un mensaje para un valor numérico por debajo del mínimo", () => {
    const schema = z.object({ price: z.number().min(0) });
    const [error] = formatZodError(getZodError(schema, { price: -5 }));
    expect(error.campo).toBe("price");
    expect(error.mensaje).toContain("mayor o igual a 0");
  });

  it("da un mensaje para un valor fuera del enum permitido", () => {
    const schema = z.object({ status: z.enum(["FREE", "OCCUPIED"]) });
    const [error] = formatZodError(getZodError(schema, { status: "BROKEN" }));
    expect(error.campo).toBe("status");
    expect(error.mensaje).toContain("FREE");
    expect(error.mensaje).toContain("OCCUPIED");
  });
});
