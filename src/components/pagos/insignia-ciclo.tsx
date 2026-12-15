import { Badge } from "@/components/ui/badge";
import { ESTADOS_CICLO } from "@/lib/cobros";

const VARIANTE: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  pendiente: "outline",
  parcial: "secondary",
  pagado: "default",
  pagado_adelantado: "default",
};

export function InsigniaCiclo({ estado }: { estado: string }) {
  return (
    <Badge variant={VARIANTE[estado] ?? "outline"}>
      {ESTADOS_CICLO.find((e) => e.valor === estado)?.etiqueta ?? estado}
    </Badge>
  );
}
