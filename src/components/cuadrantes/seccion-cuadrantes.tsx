import Link from "next/link";
import { ChartScatter, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CUADRANTES, INFO_CUADRANTE } from "@/lib/cuadrantes";
import type { AnalisisCuadrantes } from "@/lib/datos/cuadrantes";
import { formatearFechaCorta } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import { conComa, porcentaje, textoProtocolo, tipoDe } from "./textos";

/** Sección "Tests y cuadrantes" de la ficha: los últimos análisis y el acceso al histórico. */
export function SeccionCuadrantes({ id, analisis, bielaMm }: { id: string; analisis: AnalisisCuadrantes[]; bielaMm: number | null }) {
  const ultimos = analisis.slice(0, 3);
  return (
    <Card id="cuadrantes">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ChartScatter className="size-5 text-muted-foreground" aria-hidden />
          Tests y cuadrantes
        </CardTitle>
        <CardDescription>
          Análisis por cuadrantes (Coggan) con el .fit de un test de FTP, una carrera o un entrenamiento.
          {bielaMm ? ` Biela: ${conComa(bielaMm)} mm.` : " Falta el largo de biela: se pide al analizar."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {ultimos.length ? (
          <ul className="flex flex-col divide-y rounded-lg border">
            {ultimos.map((a) => (
              <li key={a.id}>
                <Link href={`/atletas/${id}/cuadrantes/${a.id}`} className="flex flex-col gap-1 p-3 hover:bg-muted/50">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{formatearFechaCorta(a.fecha)}</span>
                    <Badge variant={a.tipo === "test" ? "secondary" : "outline"}>{tipoDe(a)}</Badge>
                    <span className="text-sm text-muted-foreground">{textoProtocolo(a)}</span>
                  </span>
                  <span className="text-sm tabular-nums">
                    FTP {a.ftp} W · {CUADRANTES.map((q) => `${INFO_CUADRANTE[q].nombre} ${porcentaje(a.porcentajes[q])} %`).join(" · ")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Aún no hay análisis.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Link href={`/atletas/${id}/cuadrantes/nuevo`} className={cn(buttonVariants({ size: "sm" }), "gap-1.5")}>
            <Plus aria-hidden />
            Nuevo análisis
          </Link>
          {analisis.length > 0 && (
            <Link href={`/atletas/${id}/cuadrantes`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Histórico y comparación ({analisis.length})
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
