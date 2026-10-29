export interface DniRecord {
  dni: string;
  firstName: string;
  lastName: string;
  fullName: string;
}

// Contrato del servicio externo de consulta de DNI (RENIEC vía Decolecta en el diseño original).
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

// Proveedor simulado mientras no se contrate la API real. Para integrarla basta con
// implementar DniProvider (llamando al servicio desde el backend con su token) y usarlo en identity.service.
export class MockDniProvider implements DniProvider {
  async lookup(dni: string): Promise<DniRecord | null> {
    if (dni === MOCK_PROVIDER_FAILURE_DNI) throw new DniProviderError("Proveedor simulado no disponible");
    const person = MOCK_PEOPLE[dni];
    if (!person) return null;
    return { dni, ...person, fullName: `${person.firstName} ${person.lastName}` };
  }
}
