import { useId } from "react";
import { Input } from "./Input";

// Celular peruano: solo dígitos, máximo 9 (igual que valida la API)
export function PhoneField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">
        Teléfono (opcional)
      </label>
      <Input
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        maxLength={9}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 9))}
        placeholder="999999999"
      />
    </div>
  );
}
