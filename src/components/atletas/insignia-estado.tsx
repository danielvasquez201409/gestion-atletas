import { Badge } from "@/components/ui/badge";
import { ESTADOS_ATLETA, etiquetaDe } from "@/lib/opciones";

const VARIANTE = { activo: "default", pausado: "secondary", inactivo: "outline" } as const;

export function InsigniaEstado({ estado }: { estado: string }) {
  const variante = VARIANTE[estado as keyof typeof VARIANTE] ?? "outline";
  return <Badge variant={variante}>{etiquetaDe(ESTADOS_ATLETA, estado) || estado}</Badge>;
}
