export interface DniRecord {
  dni: string;
  firstName: string;
  lastName: string;
  fullName: string;
}

// Contrato del servicio externo de consulta de DNI.
// Devuelve null si el DNI no existe y lanza un error si el proveedor falla.
export interface DniProvider {
  lookup(dni: string): Promise<DniRecord | null>;
}

export class DniProviderError extends Error {}

const MOCK_PEOPLE: Record<string, { firstName: string; lastName: string }> = {
  "12345678": { firstName: "MARÍA ELENA", lastName: "QUISPE HUAMÁN" },
  "45678912": { firstName: "JOSÉ LUIS", lastName: "RAMÍREZ TORRES" },
  "70123456": { firstName: "ANA LUCÍA", lastName: "FLORES MENDOZA" },
  "87654321": { firstName: "CARLOS ALBERTO", lastName: "SÁNCHEZ ROJAS" },
};

// DNI reservado para probar el manejo de errores del proveedor
export const MOCK_PROVIDER_FAILURE_DNI = "99999999";

// Proveedor simulado: se usa mientras no haya DECOLECTA_TOKEN
export class MockDniProvider implements DniProvider {
  async lookup(dni: string): Promise<DniRecord | null> {
    if (dni === MOCK_PROVIDER_FAILURE_DNI) throw new DniProviderError("Proveedor simulado no disponible");
    const person = MOCK_PEOPLE[dni];
    if (!person) return null;
    return { dni, ...person, fullName: `${person.firstName} ${person.lastName}` };
  }
}

const DECOLECTA_URL = "https://api.decolecta.com/v1/reniec/dni";

// https://decolecta.gitbook.io/docs/servicios/integrations-2
export class DecolectaDniProvider implements DniProvider {
  constructor(
    private readonly token: string,
    private readonly timeoutMs: number,
  ) {}

  async lookup(dni: string): Promise<DniRecord | null> {
    const response = await fetch(`${DECOLECTA_URL}?numero=${dni}`, {
      headers: { Authorization: `Bearer ${this.token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    // El formato ya se validó antes: si rechaza el número es porque no tiene datos para él
    if ([400, 404, 422].includes(response.status)) return null;
    // 401/403: token inválido o sin permiso para DNI; 429: se acabó la cuota
    if (!response.ok) throw new DniProviderError(`Decolecta respondió ${response.status}`);

    const data = (await response.json()) as Partial<
      Record<"first_name" | "first_last_name" | "second_last_name", string | null>
    >;
    const firstName = data.first_name?.trim() ?? "";
    const lastName = [data.first_last_name, data.second_last_name].map((part) => part?.trim()).filter(Boolean).join(" ");
    if (!firstName) return null;
    return { dni, firstName, lastName, fullName: `${firstName} ${lastName}`.trim() };
  }
}
