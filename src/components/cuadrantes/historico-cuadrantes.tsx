"use client";

import { useState } from "react";
import Link from "next/link";
import { GitCompare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { INFO_CUADRANTE, CUADRANTES } from "@/lib/cuadrantes";
import { porcentaje, textoProtocolo, tipoDe } from "./textos";
import type { AnalisisCuadrantes } from "@/lib/datos/cuadrantes";
import { formatearFechaCorta } from "@/lib/fechas";
import { cn } from "@/lib/utils";

/** Lista de análisis con selección de dos para compararlos lado a lado. */
export function HistoricoCuadrantes({ atletaId, analisis }: { atletaId: string; analisis: AnalisisCuadrantes[] }) {
  const [elegidos, setElegidos] = useState<string[]>([]);
  const alternar = (id: string) =>
    setElegidos((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id].slice(-2)));

  if (!analisis.length) return <p className="text-sm text-muted-foreground">Aún no hay análisis guardados.</p>;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Marca dos para compararlos lado a lado.</p>
        <Link
          href={elegidos.length === 2 ? `/atletas/${atletaId}/cuadrantes/comparar?a=${elegidos[0]}&b=${elegidos[1]}` : "#"}
          aria-disabled={elegidos.length !== 2}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5", elegidos.length !== 2 && "pointer-events-none opacity-50")}
        >
          <GitCompare aria-hidden />
          Comparar ({elegidos.length}/2)
        </Link>
      </div>
      <ul className="flex flex-col divide-y rounded-lg border">
        {analisis.map((a) => (
          <li key={a.id} className="flex items-start gap-3 p-3">
            <input
              type="checkbox"
              className="mt-1 size-4 accent-primary"
              checked={elegidos.includes(a.id)}
              onChange={() => alternar(a.id)}
              aria-label={`Elegir el análisis del ${formatearFechaCorta(a.fecha)} para comparar`}
            />
            <Link href={`/atletas/${atletaId}/cuadrantes/${a.id}`} className="flex min-w-0 flex-1 flex-col gap-1 hover:underline-offset-2">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{formatearFechaCorta(a.fecha)}</span>
                <Badge variant={a.tipo === "test" ? "secondary" : "outline"}>{tipoDe(a)}</Badge>
                <span className="text-sm text-muted-foreground">{textoProtocolo(a)}</span>
              </span>
              <span className="text-sm tabular-nums">
                FTP {a.ftp} W · {String(a.cadencia_umbral).replace(".", ",")} rpm ·{" "}
                {CUADRANTES.map((q) => `${INFO_CUADRANTE[q].nombre} ${porcentaje(a.porcentajes[q])} %`).join(" · ")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
