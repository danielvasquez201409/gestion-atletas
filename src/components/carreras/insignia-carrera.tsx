import { Badge } from "@/components/ui/badge";
import { ESTADOS_CARRERA, etiquetaDe } from "@/lib/opciones";

export function InsigniaCarrera({ estado }: { estado: string }) {
  return (
    <Badge variant={estado === "completada" ? "default" : "outline"}>
      {etiquetaDe(ESTADOS_CARRERA, estado) || estado}
    </Badge>
  );
}
