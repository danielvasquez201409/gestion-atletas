import { AlertTriangle } from "lucide-react";
import {
  AVISO_ASIMETRIA,
  INFO_METRICA,
  METRICAS,
  NOMBRE_MODALIDAD,
  type Estado,
  type Metrica,
  type Modalidad,
  type Rango,
  type ResumenFrontal,
  type ResumenLateral,
} from "@/lib/bikefit";
import { cn } from "@/lib/utils";

const ESTILO: Record<Estado, { texto: string; clase: string }> = {
  bien: { texto: "En rango", clase: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" },
  limite: { texto: "En el límite", clase: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  fuera: { texto: "Fuera de rango", clase: "bg-red-500/15 text-red-700 dark:text-red-400" },
  info: { texto: "Informativo", clase: "bg-muted text-muted-foreground" },
};

function Estado({ estado }: { estado: Estado }) {
  return <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", ESTILO[estado].clase)}>{ESTILO[estado].texto}</span>;
}

function Diferencia({ actual, anterior }: { actual: number; anterior?: number }) {
  if (anterior === undefined) return <span className="text-muted-foreground">—</span>;
  const d = Math.round((actual - anterior) * 10) / 10;
  return (
    <span className="tabular-nums">
      {Math.round(anterior)}° <span className="text-xs text-muted-foreground">({d > 0 ? "+" : ""}{d}°)</span>
    </span>
  );
}

/** Tabla de la vista lateral. Con `anterior`, agrega la columna para comparar. */
export function TablaLateral({
  resumen,
  rangos,
  modalidad,
  anterior,
}: {
  resumen: ResumenLateral;
  rangos: Record<Metrica, Rango>;
  modalidad: Modalidad;
  anterior?: { fecha: string; resumen: ResumenLateral };
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {NOMBRE_MODALIDAD[modalidad]} · lado {resumen.lado} a la cámara · {resumen.pedaladas}{" "}
        {resumen.pedaladas === 1 ? "pedalada" : "pedaladas"}
        {resumen.cadencia ? ` · ${resumen.cadencia} rpm` : ""}
      </p>
      {resumen.pedaladas < 5 && (
        <p className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          Se detectaron pocas pedaladas. Analiza un tramo más largo de pedaleo estable para un resultado confiable.
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-1 pr-3 font-medium">Ángulo</th>
              <th className="py-1 pr-3 font-medium">Promedio</th>
              <th className="py-1 pr-3 font-medium">Mín – máx</th>
              <th className="py-1 pr-3 font-medium">Referencia</th>
              <th className="py-1 pr-3 font-medium">Estado</th>
              {anterior && <th className="py-1 font-medium">Antes ({anterior.fecha})</th>}
            </tr>
          </thead>
          <tbody className="divide-y">
            {METRICAS.map((m) => {
              const v = resumen.metricas[m];
              const r = rangos[m];
              return (
                <tr key={m}>
                  <td className="py-2 pr-3" title={INFO_METRICA[m].ayuda}>
                    {INFO_METRICA[m].nombre}
                  </td>
                  <td className="py-2 pr-3 font-semibold tabular-nums">{v ? `${Math.round(v.promedio)}°` : "—"}</td>
                  <td className="py-2 pr-3 text-muted-foreground tabular-nums">{v ? `${Math.round(v.min)}° – ${Math.round(v.max)}°` : "—"}</td>
                  <td className="py-2 pr-3 text-muted-foreground tabular-nums">{r ? `${r.min}° – ${r.max}°` : "—"}</td>
                  <td className="py-2 pr-3">{v ? <Estado estado={v.estado} /> : <span className="text-xs text-muted-foreground">Sin datos</span>}</td>
                  {anterior && (
                    <td className="py-2">{v ? <Diferencia actual={v.promedio} anterior={anterior.resumen.metricas[m]?.promedio} /> : "—"}</td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Video en 2D: los ángulos pueden variar 3–6° frente a un sistema de marcadores. «En el límite» = hasta 3° fuera
        del rango.
      </p>
      <p className="flex gap-1.5 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          <strong className="text-foreground">Cadera:</strong> la app ubica la cadera en el centro de la articulación, no en el
          trocánter mayor donde se pone el marcador en un bikefit. Por eso el ángulo de cadera puede dar unos grados distinto
          al de un sistema con marcadores; compáralo sobre todo entre análisis del mismo atleta.
        </span>
      </p>
    </div>
  );
}

/** Resultados de la vista frontal: desvío lateral de cada rodilla. */
export function TablaFrontal({ resumen, anterior }: { resumen: ResumenFrontal; anterior?: { fecha: string; resumen: ResumenFrontal } }) {
  const fila = (nombre: string, lado: "izquierda" | "derecha") => {
    const v = resumen[lado];
    const a = anterior?.resumen[lado];
    return (
      <tr key={lado}>
        <td className="py-2 pr-3">{nombre}</td>
        <td className="py-2 pr-3 font-semibold tabular-nums">{v ? `${v.recorrido} %` : "—"}</td>
        <td className="py-2 pr-3 text-muted-foreground tabular-nums">{v ? `${v.promedio > 0 ? "+" : ""}${v.promedio} %` : "—"}</td>
        {anterior && <td className="py-2 tabular-nums">{a ? `${a.recorrido} %` : "—"}</td>}
      </tr>
    );
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-1 pr-3 font-medium">Rodilla</th>
              <th className="py-1 pr-3 font-medium">Recorrido lateral</th>
              <th className="py-1 pr-3 font-medium">Posición media</th>
              {anterior && <th className="py-1 font-medium">Recorrido antes ({anterior.fecha})</th>}
            </tr>
          </thead>
          <tbody className="divide-y">
            {fila("Izquierda", "izquierda")}
            {fila("Derecha", "derecha")}
          </tbody>
        </table>
      </div>
      {resumen.diferencia !== null && resumen.diferencia >= AVISO_ASIMETRIA && (
        <p className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          Las rodillas se mueven distinto: diferencia de {resumen.diferencia} puntos entre izquierda y derecha.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Medido respecto a la línea cadera–tobillo, en % del largo de la pierna (rodilla–tobillo). Recorrido = cuánto se
        mueve la rodilla de lado a lado. Posición media positiva = rodilla hacia afuera; negativa = hacia adentro. Sin rango
        de referencia: lo interpretas tú. Graba de frente al atleta.
      </p>
    </div>
  );
}
