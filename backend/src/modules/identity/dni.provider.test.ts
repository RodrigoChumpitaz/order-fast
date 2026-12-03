import { DecolectaDniProvider, DniProviderError } from "./dni.provider";

// Respuestas según https://decolecta.gitbook.io/docs/servicios/integrations-2
const fetchMock = jest.spyOn(globalThis, "fetch");
const provider = new DecolectaDniProvider("token-de-prueba", 1000);

function reply(status: number, body: unknown = {}) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
}

afterAll(() => fetchMock.mockRestore());

describe("DecolectaDniProvider", () => {
  it("envía el token y ordena nombres antes que apellidos", async () => {
    reply(200, {
      first_name: "ROXANA KARINA",
      first_last_name: "DELGADO",
      second_last_name: "HUAMANI",
      full_name: "DELGADO HUAMANI ROXANA KARINA",
      document_number: "46027897",
    });
    expect(await provider.lookup("46027897")).toEqual({
      dni: "46027897",
      firstName: "ROXANA KARINA",
      lastName: "DELGADO HUAMANI",
      fullName: "ROXANA KARINA DELGADO HUAMANI",
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.decolecta.com/v1/reniec/dni?numero=46027897");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer token-de-prueba" });
  });

  it("acepta personas con un solo apellido", async () => {
    reply(200, { first_name: "ANA", first_last_name: "ROJAS", second_last_name: "" });
    expect((await provider.lookup("11111111"))?.fullName).toBe("ANA ROJAS");
  });

  it("devuelve null si no hay datos para el DNI", async () => {
    for (const status of [400, 404, 422]) {
      reply(status, { error: "Invalid request" });
      expect(await provider.lookup("11111111")).toBeNull();
    }
    reply(200, {});
    expect(await provider.lookup("11111111")).toBeNull();
  });

  it("falla si el token no sirve, se acabó la cuota o el servicio está caído", async () => {
    for (const status of [401, 403, 429, 500]) {
      reply(status);
      await expect(provider.lookup("11111111")).rejects.toThrow(DniProviderError);
    }
  });
});
