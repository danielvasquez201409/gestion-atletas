"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorFormulario } from "@/components/formulario/campos";
import { INFO_METRICA, METRICAS, MODALIDADES, NOMBRE_MODALIDAD, RANGOS_INICIALES, type Rangos } from "@/lib/bikefit";
import { guardarRangosBikefit } from "@/app/(app)/atletas/[id]/bikefit/acciones";

/** Tabla para ajustar los rangos de referencia de cada modalidad. Vacío = solo informativo. */
export function EditorRangos({ rangos }: { rangos: Rangos }) {
  const [valores, setValores] = useState(() =>
    Object.fromEntries(
      MODALIDADES.flatMap((mod) =>
        METRICAS.flatMap((m) => [
          [`${mod}.${m}.min`, rangos[mod][m]?.min?.toString() ?? ""],
          [`${mod}.${m}.max`, rangos[mod][m]?.max?.toString() ?? ""],
        ]),
      ),
    ) as Record<string, string>,
  );
  const [estado, setEstado] = useState<{ error?: string; ok?: boolean }>({});
  const [pendiente, iniciar] = useTransition();

  function armar(): Rangos | string {
    const r = structuredClone(RANGOS_INICIALES);
    for (const mod of MODALIDADES) {
      for (const m of METRICAS) {
        const min = valores[`${mod}.${m}.min`].trim(), max = valores[`${mod}.${m}.max`].trim();
        if (!min && !max) { r[mod][m] = null; continue; }
        const a = Number(min.replace(",", ".")), b = Number(max.replace(",", "."));
        if (!min || !max || !Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b > 180 || a >= b) {
          return `${NOMBRE_MODALIDAD[mod]} · ${INFO_METRICA[m].nombre}: escribe mínimo y máximo (0–180°, mínimo menor que máximo) o deja los dos vacíos.`;
        }
        r[mod][m] = { min: a, max: b };
      }
    }
    return r;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-1 pr-3 font-medium">Ángulo</th>
              {MODALIDADES.map((mod) => (
                <th key={mod} className="py-1 pr-3 font-medium">{NOMBRE_MODALIDAD[mod]} (mín – máx)</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {METRICAS.map((m) => (
              <tr key={m}>
                <td className="py-2 pr-3">{INFO_METRICA[m].nombre}</td>
                {MODALIDADES.map((mod) => (
                  <td key={mod} className="py-2 pr-3">
                    <div className="flex items-center gap-1">
                      {(["min", "max"] as const).map((k, j) => (
                        <span key={k} className="flex items-center gap-1">
                          {j === 1 && <span className="text-muted-foreground">–</span>}
                          <Input
                            inputMode="decimal"
                            className="h-8 w-16"
                            aria-label={`${NOMBRE_MODALIDAD[mod]} ${INFO_METRICA[m].nombre} ${k === "min" ? "mínimo" : "máximo"}`}
                            value={valores[`${mod}.${m}.${k}`]}
                            onChange={(e) => setValores((v) => ({ ...v, [`${mod}.${m}.${k}`]: e.target.value }))}
                          />
                        </span>
                      ))}
                      <span className="text-muted-foreground">°</span>
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Deja mínimo y máximo vacíos para que un ángulo sea solo informativo.</p>
      <ErrorFormulario mensaje={estado.error} />
      {estado.ok && <p className="text-sm text-emerald-700 dark:text-emerald-400">Rangos guardados.</p>}
      <Button
        type="button"
        className="w-fit"
        disabled={pendiente}
        onClick={() => {
          const r = armar();
          if (typeof r === "string") return setEstado({ error: r });
          iniciar(async () => setEstado(await guardarRangosBikefit(r)));
        }}
      >
        {pendiente ? "Guardando…" : "Guardar rangos"}
      </Button>
    </div>
  );
}
