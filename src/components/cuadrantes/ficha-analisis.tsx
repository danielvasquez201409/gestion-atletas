import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TablaPorcentajes } from "@/components/cuadrantes/analizador-cuadrantes";
import { AVISO_RAMPA, formatearDuracion } from "@/lib/cuadrantes";
import type { AnalisisConImagen } from "@/lib/datos/cuadrantes";
import { formatearFechaLarga } from "@/lib/fechas";
import { conComa, textoProtocolo, tipoDe } from "./textos";

/** Imagen, datos y porcentajes de un análisis guardado (en el detalle y en la comparación). */
export function FichaAnalisis({ a, comparar }: { a: AnalisisConImagen; comparar?: AnalisisConImagen }) {
  const rampa = a.tipo === "test" && a.protocolo === "rampa";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{formatearFechaLarga(a.fecha)}</span>
        <Badge variant={a.tipo === "test" ? "secondary" : "outline"}>{tipoDe(a)}</Badge>
        <Badge variant="outline">{textoProtocolo(a)}</Badge>
      </div>
      {rampa && (
        <p className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {AVISO_RAMPA}.
        </p>
      )}
      {a.url ? (
        <a href={a.url} target="_blank" rel="noopener noreferrer" className="overflow-hidden rounded-lg border">
          {/* eslint-disable-next-line @next/next/no-img-element -- enlace temporal firmado de Storage */}
          <img src={a.url} alt={`Gráfico de cuadrantes del ${formatearFechaLarga(a.fecha)}`} className="h-auto w-full" />
        </a>
      ) : (
        <p className="text-sm text-muted-foreground">Sin imagen del gráfico.</p>
      )}
      <TablaPorcentajes porcentajes={a.porcentajes} comparar={comparar?.porcentajes} />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
        <Dato etiqueta="FTP" valor={`${a.ftp} W`} />
        <Dato etiqueta="Cadencia de umbral" valor={`${conComa(a.cadencia_umbral)} rpm`} />
        <Dato etiqueta="Largo de biela" valor={`${conComa(a.biela_mm)} mm`} />
        <Dato etiqueta="Tramo" valor={`${formatearDuracion(a.inicio_s)}–${formatearDuracion(a.fin_s)} (${formatearDuracion(a.fin_s - a.inicio_s)})`} />
        {a.potencia_media !== null && <Dato etiqueta="Potencia media del tramo" valor={`${Math.round(a.potencia_media)} W`} />}
        <Dato etiqueta="Tiempo pedaleando" valor={formatearDuracion(a.segundos_pedaleando)} />
        {a.esfuerzo_5min !== null && <Dato etiqueta="Esfuerzo máximo de 5 min antes" valor={a.esfuerzo_5min ? "Sí" : "No"} />}
      </dl>
      {a.notas && <p className="whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm">{a.notas}</p>}
    </div>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="tabular-nums">{valor}</dd>
    </div>
  );
}
