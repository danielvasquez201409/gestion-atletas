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
import {
  AVISO_ALINEACION,
  AVISO_CAIDA,
  INFO_METRICA_TROTE,
  METRICAS_TROTE,
  NOMBRE_PISADA,
  type LadoFrontalTrote,
  type RangosTrote,
  type ResumenTroteFrontal,
  type ResumenTroteLateral,
  type TipoPisada,
} from "@/lib/trote";
import { INFO_METRICA_NATACION, METRICAS_NATACION, type LadoNatacion, type RangosNatacion, type ResumenNatacion } from "@/lib/natacion";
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

// ---------------------------------------------------------------------------
// Trote
// ---------------------------------------------------------------------------

const conUnidad = (v: number, unidad: string) => (unidad === "°" ? `${Math.round(v)}°` : `${Math.round(v)} ${unidad}`);

/** Tabla de la vista lateral de trote. Con `anterior`, agrega la columna para comparar. */
export function TablaTroteLateral({
  resumen,
  rangos,
  anterior,
}: {
  resumen: ResumenTroteLateral;
  rangos: RangosTrote;
  anterior?: { fecha: string; resumen: ResumenTroteLateral };
}) {
  const total = resumen.pisadas.talon + resumen.pisadas.medio + resumen.pisadas.antepie;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Pierna {resumen.lado} (la más cercana a la cámara) · {resumen.contactos} {resumen.contactos === 1 ? "apoyo" : "apoyos"}
        {total > 0 &&
          ` · pisada: ${(Object.keys(resumen.pisadas) as TipoPisada[])
            .filter((k) => resumen.pisadas[k])
            .map((k) => `${NOMBRE_PISADA[k].toLowerCase()} ${Math.round((100 * resumen.pisadas[k]) / total)} %`)
            .join(", ")}`}
      </p>
      {resumen.contactos < 7 && (
        <p className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          Se detectaron pocos apoyos (se recomiendan al menos 7). Analiza un tramo más largo; en la calle, graba varias pasadas.
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-1 pr-3 font-medium">Medida</th>
              <th className="py-1 pr-3 font-medium">Promedio</th>
              <th className="py-1 pr-3 font-medium">Mín – máx</th>
              <th className="py-1 pr-3 font-medium">Referencia</th>
              <th className="py-1 pr-3 font-medium">Estado</th>
              {anterior && <th className="py-1 font-medium">Antes ({anterior.fecha})</th>}
            </tr>
          </thead>
          <tbody className="divide-y">
            {METRICAS_TROTE.map((m) => {
              const v = resumen.metricas[m];
              const r = rangos[m];
              const u = INFO_METRICA_TROTE[m].unidad;
              const antes = anterior?.resumen.metricas[m]?.promedio;
              return (
                <tr key={m}>
                  <td className="py-2 pr-3" title={INFO_METRICA_TROTE[m].ayuda}>
                    {INFO_METRICA_TROTE[m].nombre}
                  </td>
                  <td className="py-2 pr-3 font-semibold tabular-nums">{v ? conUnidad(v.promedio, u) : "—"}</td>
                  <td className="py-2 pr-3 text-muted-foreground tabular-nums">
                    {v && m !== "cadencia" ? `${Math.round(v.min)} – ${conUnidad(v.max, u)}` : "—"}
                  </td>
                  <td className="py-2 pr-3 text-muted-foreground tabular-nums">{r ? `${r.min} – ${conUnidad(r.max, u)}` : "—"}</td>
                  <td className="py-2 pr-3">{v ? <Estado estado={v.estado} /> : <span className="text-xs text-muted-foreground">Sin datos</span>}</td>
                  {anterior && (
                    <td className="py-2 tabular-nums">
                      {v && antes !== undefined ? (
                        <>
                          {conUnidad(antes, u)}{" "}
                          <span className="text-xs text-muted-foreground">
                            ({v.promedio - antes > 0 ? "+" : ""}
                            {Math.round((v.promedio - antes) * 10) / 10})
                          </span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Video en 2D: los ángulos pueden variar 3–6°. El contacto se detecta cuando el pie llega a la línea del piso; con
        menos de 120 cuadros por segundo, el tiempo de contacto es aproximado. El tronco revísalo con «Medir ángulo».
        En el video, la rodilla y la cadera muestran el ángulo interno (amarillo) y el externo (rosado, 360° − interno); la
        rodilla de esta tabla es la flexión: 180° − ángulo interno.
      </p>
    </div>
  );
}

/** Resultados de la vista frontal de trote: alineación del aterrizaje y caída de cadera. */
export function TablaTroteFrontal({ resumen, anterior }: { resumen: ResumenTroteFrontal; anterior?: { fecha: string; resumen: ResumenTroteFrontal } }) {
  const fila = (nombre: string, lado: "izquierda" | "derecha") => {
    const v: LadoFrontalTrote | null = resumen[lado];
    const a = anterior?.resumen[lado];
    return (
      <tr key={lado}>
        <td className="py-2 pr-3">{nombre}</td>
        <td className="py-2 pr-3 text-muted-foreground tabular-nums">{v ? v.apoyos : "—"}</td>
        <td className="py-2 pr-3 font-semibold tabular-nums">
          {v ? `${Math.round(v.alineacion)} %` : "—"}
          {v && v.cruces > 0 && <span className="ml-1 text-xs font-normal text-amber-700 dark:text-amber-400">cruza {v.cruces}×</span>}
        </td>
        <td className="py-2 pr-3 font-semibold tabular-nums">{v && v.caida !== null ? `${v.caida}°` : "—"}</td>
        {anterior && (
          <td className="py-2 tabular-nums">
            {a ? `${Math.round(a.alineacion)} % · ${a.caida !== null ? `${a.caida}°` : "—"}` : "—"}
          </td>
        )}
      </tr>
    );
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-1 pr-3 font-medium">Apoyo</th>
              <th className="py-1 pr-3 font-medium">Pisadas</th>
              <th className="py-1 pr-3 font-medium">Aterrizaje respecto al eje</th>
              <th className="py-1 pr-3 font-medium">Caída de la cadera contraria</th>
              {anterior && <th className="py-1 font-medium">Antes ({anterior.fecha})</th>}
            </tr>
          </thead>
          <tbody className="divide-y">
            {fila("Pie izquierdo", "izquierda")}
            {fila("Pie derecho", "derecha")}
          </tbody>
        </table>
      </div>
      {resumen.difCaida !== null && resumen.difCaida >= AVISO_CAIDA && (
        <p className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          La cadera cae distinto según el apoyo: {resumen.difCaida}° de diferencia entre lados.
        </p>
      )}
      {resumen.difAlineacion !== null && resumen.difAlineacion >= AVISO_ALINEACION && (
        <p className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          Los pies aterrizan distinto respecto al eje: {resumen.difAlineacion} puntos de diferencia.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Aterrizaje: dónde cae el tobillo respecto al eje central (punto medio entre caderas), en % del ancho de cadera: 0 % =
        sobre el eje, 50 % = debajo de su propia cadera, negativo = cruza el eje. Caída de cadera: cuánto baja la cadera del
        lado contrario durante el apoyo, respecto a la posición media de la pelvis. Sin rango de referencia: en 2D la
        diferencia mínima confiable es de unos 3°.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Natación
// ---------------------------------------------------------------------------

const enUnidad = (v: number, unidad: string) => {
  const n = Math.round(v * 10) / 10;
  return unidad === "°" ? `${n}°` : unidad === "%" ? `${n} %` : `${n}`;
};

/** Resultados de natación: medidas generales y por brazo. Con `anterior`, agrega la comparación. */
export function TablaNatacion({
  resumen,
  rangos,
  anterior,
}: {
  resumen: ResumenNatacion;
  rangos: RangosNatacion;
  anterior?: { fecha: string; resumen: ResumenNatacion };
}) {
  const presentes = METRICAS_NATACION.filter((m) => resumen.metricas[m]);
  const brazo = (l: LadoNatacion) =>
    [
      l.codo_salida && `antes de salir ${enUnidad(l.codo_salida.promedio, "°")}`,
      l.entrada && `entrada ${enUnidad(l.entrada.promedio, "°")}${l.cruces ? ` (cruza ${l.cruces}×)` : ""}`,
      l.respiraciones > 0 && `${l.respiraciones} ${l.respiraciones === 1 ? "respiración" : "respiraciones"}`,
    ].filter(Boolean);
  const izq = brazo(resumen.izquierda), der = brazo(resumen.derecha);

  if (!presentes.length && !izq.length && !der.length) {
    return <p className="text-sm text-muted-foreground">Todavía no hay marcas. Pausa el video y agrega la primera.</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-1 pr-3 font-medium">Medida</th>
              <th className="py-1 pr-3 font-medium">Promedio</th>
              <th className="py-1 pr-3 font-medium">Mín – máx</th>
              <th className="py-1 pr-3 font-medium">Marcas</th>
              <th className="py-1 pr-3 font-medium">Referencia</th>
              <th className="py-1 pr-3 font-medium">Estado</th>
              {anterior && <th className="py-1 font-medium">Antes ({anterior.fecha})</th>}
            </tr>
          </thead>
          <tbody className="divide-y">
            {presentes.map((m) => {
              const v = resumen.metricas[m]!;
              const r = rangos[m];
              const u = INFO_METRICA_NATACION[m].unidad;
              const antes = anterior?.resumen.metricas[m]?.promedio;
              return (
                <tr key={m}>
                  <td className="py-2 pr-3" title={INFO_METRICA_NATACION[m].ayuda}>
                    {INFO_METRICA_NATACION[m].nombre}
                    {u && u !== "°" && u !== "%" && <span className="text-xs text-muted-foreground"> ({u})</span>}
                  </td>
                  <td className="py-2 pr-3 font-semibold tabular-nums">{enUnidad(v.promedio, u)}</td>
                  <td className="py-2 pr-3 text-muted-foreground tabular-nums">
                    {v.muestras > 1 && m !== "frecuencia" ? `${enUnidad(v.min, u)} – ${enUnidad(v.max, u)}` : "—"}
                  </td>
                  <td className="py-2 pr-3 text-muted-foreground tabular-nums">{v.muestras}</td>
                  <td className="py-2 pr-3 text-muted-foreground tabular-nums">{r ? `${r.min} – ${enUnidad(r.max, u)}` : "—"}</td>
                  <td className="py-2 pr-3">
                    <Estado estado={v.estado} />
                  </td>
                  {anterior && (
                    <td className="py-2 tabular-nums">
                      {antes !== undefined ? (
                        <>
                          {enUnidad(antes, u)}{" "}
                          <span className="text-xs text-muted-foreground">
                            ({v.promedio - antes > 0 ? "+" : ""}
                            {Math.round((v.promedio - antes) * 10) / 10})
                          </span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {(izq.length > 0 || der.length > 0) && (
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <p>
            <span className="font-medium">Brazo izquierdo:</span> {izq.length ? izq.join(" · ") : "sin marcas"}
          </p>
          <p>
            <span className="font-medium">Brazo derecho:</span> {der.length ? der.join(" · ") : "sin marcas"}
          </p>
        </div>
      )}
      {resumen.izquierda.cruces + resumen.derecha.cruces > 0 && (
        <p className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          La mano entra cruzando el eje del cuerpo en {resumen.izquierda.cruces + resumen.derecha.cruces} de las marcas.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Medido sobre puntos marcados por el entrenador en video 2D; con la toma desde fuera del agua, la refracción puede
        cambiar los ángulos bajo el agua unos grados. Entrada de la mano: ángulo de la línea hombro→mano respecto al eje del
        cuerpo; positivo = va hacia el eje, negativo = abre hacia afuera.
      </p>
    </div>
  );
}
