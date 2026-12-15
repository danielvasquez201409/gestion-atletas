"use client";

import { useState } from "react";
import { formatearCOP } from "@/lib/moneda";
import { cn } from "@/lib/utils";

export type FilaGrafico = {
  /** "AAAA-MM" */
  mes: string;
  /** "dic", "ene"… */
  corto: string;
  /** "diciembre de 2026" */
  largo: string;
  recibido: number;
  esperado: number;
  enCurso: boolean;
};

const compacto = new Intl.NumberFormat("es-CO", { notation: "compact", maximumFractionDigits: 1 });
const ALTO = 176; // px del área del gráfico

/**
 * Columnas de lo recibido cada mes, con una marca punteada de lo esperado.
 * Al pasar el mouse o tocar una columna se ve el detalle del mes.
 */
export function GraficoIngresos({ filas, escala }: { filas: FilaGrafico[]; escala: number[] }) {
  const [activa, setActiva] = useState<number | null>(null);
  const tope = escala[escala.length - 1] || 1;
  const alto = (valor: number) => (Math.min(valor, tope) / tope) * ALTO;
  const detalle = activa === null ? null : filas[activa];

  return (
    <div className="flex flex-col gap-3">
      {/* Leyenda */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-primary" aria-hidden />
          Recibido
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-4 border-t-[1.5px] border-dashed border-muted-foreground" aria-hidden />
          Esperado
        </span>
      </div>

      {/* Detalle del mes señalado */}
      <div className="min-h-10 text-sm" aria-live="polite">
        {detalle ? (
          <p>
            <span className="font-medium first-letter:uppercase">{detalle.largo}</span>
            {detalle.enCurso && <span className="text-muted-foreground"> (en curso)</span>}
            <br />
            <span className="text-muted-foreground">Recibido </span>
            <span className="font-semibold tabular-nums">{formatearCOP(detalle.recibido)}</span>
            <span className="text-muted-foreground"> de </span>
            <span className="tabular-nums">{formatearCOP(detalle.esperado)}</span>
            <span className="text-muted-foreground"> esperado</span>
          </p>
        ) : (
          <p className="text-muted-foreground">Toca o pasa el mouse por un mes para ver el detalle.</p>
        )}
      </div>

      <div className="flex gap-2">
        {/* Eje de valores */}
        <div className="relative w-9 shrink-0 text-right text-[10px] text-muted-foreground" style={{ height: ALTO }}>
          {escala.map((v) => (
            <span key={v} className="absolute right-0 translate-y-1/2 tabular-nums" style={{ bottom: alto(v) }}>
              {v === 0 ? "0" : compacto.format(v)}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          {/* Área del gráfico */}
          <div className="relative" style={{ height: ALTO }} onPointerLeave={() => setActiva(null)}>
            {escala.map((v) => (
              <div
                key={v}
                className="pointer-events-none absolute inset-x-0 border-t border-border"
                style={{ bottom: alto(v) }}
                aria-hidden
              />
            ))}
            <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${filas.length}, minmax(0, 1fr))` }}>
              {filas.map((f, i) => (
                <button
                  key={f.mes}
                  type="button"
                  onPointerEnter={() => setActiva(i)}
                  onFocus={() => setActiva(i)}
                  onClick={() => setActiva(i)}
                  aria-label={`${f.largo}: recibido ${formatearCOP(f.recibido)} de ${formatearCOP(f.esperado)} esperado`}
                  className={cn("relative h-full rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring", activa === i && "bg-muted/60")}
                >
                  <span
                    className={cn(
                      "absolute bottom-0 left-1/2 w-[min(24px,60%)] -translate-x-1/2 rounded-t-[4px] bg-primary transition-opacity",
                      f.enCurso && "opacity-60",
                      activa !== null && activa !== i && "opacity-40",
                    )}
                    style={{ height: alto(f.recibido) }}
                  />
                  {f.esperado > 0 && (
                    <span
                      className="absolute left-1/2 w-[min(34px,85%)] -translate-x-1/2 border-t-[1.5px] border-dashed border-muted-foreground"
                      style={{ bottom: alto(f.esperado) }}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
          {/* Meses */}
          <div className="mt-1 grid text-center text-[10px] text-muted-foreground" style={{ gridTemplateColumns: `repeat(${filas.length}, minmax(0, 1fr))` }}>
            {filas.map((f, i) => (
              <span key={f.mes} className={cn("truncate", activa === i && "font-semibold text-foreground")}>
                {f.corto}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Tabla con los mismos datos */}
      <details className="text-sm">
        <summary className="cursor-pointer text-xs text-muted-foreground">Ver tabla</summary>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="py-1 font-medium">Mes</th>
              <th className="py-1 text-right font-medium">Esperado</th>
              <th className="py-1 text-right font-medium">Recibido</th>
            </tr>
          </thead>
          <tbody>
            {[...filas].reverse().map((f) => (
              <tr key={f.mes} className="border-t">
                <td className="py-1.5 first-letter:uppercase">
                  {f.largo}
                  {f.enCurso && <span className="text-muted-foreground"> (en curso)</span>}
                </td>
                <td className="py-1.5 text-right tabular-nums">{formatearCOP(f.esperado)}</td>
                <td className="py-1.5 text-right font-medium tabular-nums">{formatearCOP(f.recibido)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
