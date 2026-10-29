import { api, type ApiSuccess } from "@/lib/api";
import type { DniRecord } from "@/types";

export async function lookupDni(dni: string): Promise<DniRecord> {
  const { data } = await api.get<ApiSuccess<DniRecord>>(`/identity/dni/${dni}`);
  return data.data;
}
