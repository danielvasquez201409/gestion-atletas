import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Campo para el código de 6 dígitos de la app de autenticación. */
export function CampoCodigo({
  valor,
  alCambiar,
  deshabilitado,
}: {
  valor: string;
  alCambiar: (valor: string) => void;
  deshabilitado?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="codigo">Código de 6 dígitos</Label>
      <Input
        id="codigo"
        name="codigo"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        required
        autoFocus
        disabled={deshabilitado}
        value={valor}
        onChange={(e) => alCambiar(e.target.value.replace(/\D/g, "").slice(0, 6))}
        className="h-11 text-center font-mono text-xl tracking-[0.4em]"
      />
    </div>
  );
}
