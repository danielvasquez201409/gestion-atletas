"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorFormulario } from "@/components/formulario/campos";
import { INFO_METRICA_NATACION, METRICAS_NATACION, RANGOS_NATACION_INICIALES, type RangosNatacion } from "@/lib/natacion";
import { guardarRangosNatacion } from "@/app/(app)/atletas/[id]/natacion/acciones";

/** Tabla para ajustar los rangos de referencia de natación. Vacío = solo informativo. */
export function EditorRangosNatacion({ rangos }: { rangos: RangosNatacion }) {
  const [valores, setValores] = useState(
    () =>
      Object.fromEntries(
        METRICAS_NATACION.flatMap((m) => [
          [`${m}.min`, rangos[m]?.min?.toString() ?? ""],
          [`${m}.max`, rangos[m]?.max?.toString() ?? ""],
        ]),
      ) as Record<string, string>,
  );
  const [estado, setEstado] = useState<{ error?: string; ok?: boolean }>({});
  const [pendiente, iniciar] = useTransition();

  function armar(): RangosNatacion | string {
    const r = structuredClone(RANGOS_NATACION_INICIALES);
    for (const m of METRICAS_NATACION) {
      const min = valores[`${m}.min`].trim(), max = valores[`${m}.max`].trim();
      if (!min && !max) { r[m] = null; continue; }
      const a = Number(min.replace(",", ".")), b = Number(max.replace(",", "."));
      if (!min || !max || !Number.isFinite(a) || !Number.isFinite(b) || a >= b) {
        return `${INFO_METRICA_NATACION[m].nombre}: escribe mínimo y máximo (mínimo menor que máximo) o deja los dos vacíos.`;
      }
      r[m] = { min: a, max: b };
    }
    return r;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-1 pr-3 font-medium">Medida</th>
              <th className="py-1 pr-3 font-medium">Rango (mín – máx)</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {METRICAS_NATACION.map((m) => (
              <tr key={m}>
                <td className="py-2 pr-3">{INFO_METRICA_NATACION[m].nombre}</td>
                <td className="py-2 pr-3">
                  <div className="flex items-center gap-1">
                    {(["min", "max"] as const).map((k, j) => (
                      <span key={k} className="flex items-center gap-1">
                        {j === 1 && <span className="text-muted-foreground">–</span>}
                        <Input
                          inputMode="decimal"
                          className="h-8 w-16"
                          aria-label={`${INFO_METRICA_NATACION[m].nombre} ${k === "min" ? "mínimo" : "máximo"}`}
                          value={valores[`${m}.${k}`]}
                          onChange={(e) => setValores((v) => ({ ...v, [`${m}.${k}`]: e.target.value }))}
                        />
                      </span>
                    ))}
                    <span className="text-muted-foreground">{INFO_METRICA_NATACION[m].unidad}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Deja mínimo y máximo vacíos para que una medida sea solo informativa.</p>
      <ErrorFormulario mensaje={estado.error} />
      {estado.ok && <p className="text-sm text-emerald-700 dark:text-emerald-400">Rangos guardados.</p>}
      <Button
        type="button"
        className="w-fit"
        disabled={pendiente}
        onClick={() => {
          const r = armar();
          if (typeof r === "string") return setEstado({ error: r });
          iniciar(async () => setEstado(await guardarRangosNatacion(r)));
        }}
      >
        {pendiente ? "Guardando…" : "Guardar rangos"}
      </Button>
    </div>
  );
}
