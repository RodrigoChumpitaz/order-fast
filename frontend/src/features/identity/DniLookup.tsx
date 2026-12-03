import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { apiErrorMessage } from "@/lib/api";
import type { DniRecord } from "@/types";
import { lookupDni } from "./api";

// RF12: autocompleta los datos de la persona a partir de su DNI (consulta hecha por el backend)
export function DniLookup({ onFound }: { onFound: (record: DniRecord) => void }) {
  const [dni, setDni] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: lookupDni,
    onSuccess: (record) => {
      setError(null);
      onFound(record);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  function handleLookup() {
    if (dni.length !== 8) {
      setError("El DNI debe tener 8 dígitos.");
      return;
    }
    mutation.mutate(dni);
  }

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-ink">DNI (opcional, para autocompletar tu nombre)</label>
      <div className="flex gap-2">
        <Input
          inputMode="numeric"
          maxLength={8}
          value={dni}
          onChange={(e) => setDni(e.target.value.replace(/\D/g, "").slice(0, 8))}
          onKeyDown={(e) => e.key === "Enter" && handleLookup()}
          placeholder="12345678"
        />
        <Button type="button" variant="secondary" onClick={handleLookup} disabled={mutation.isPending}>
          <Search size={14} />
          {mutation.isPending ? "Buscando..." : "Buscar"}
        </Button>
      </div>
      {error && <p className="mt-1 text-xs text-status-cancelled">{error}</p>}
      <p className="mt-1 text-xs text-muted">Solo lo usamos para buscar tu nombre. No guardamos tu DNI.</p>
    </div>
  );
}
