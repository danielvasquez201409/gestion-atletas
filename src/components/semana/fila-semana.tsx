"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { guardarNota, marcarCasilla } from "@/app/(app)/semana/acciones";
import type { CasillaSemana } from "@/lib/semanas";
import { cn } from "@/lib/utils";

type Fila = {
  id: string;
  analizada: boolean;
  fecha_analisis: string | null;
  planeada: boolean;
  fecha_plan: string | null;
  nota: string | null;
  atleta: { id: string; nombre: string; estado: string } | null;
};

const corta = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", day: "numeric", month: "short" });
const fechaCorta = (f: string | null) => (f ? corta.format(new Date(`${f}T00:00:00Z`)) : "");

/** Una fila del control semanal: atleta, casillas "Analizada" y "Planeada" y nota de la semana. */
export function FilaSemana({ fila }: { fila: Fila }) {
  const [casillas, marcarOptimista] = useOptimistic(
    { analizada: fila.analizada, planeada: fila.planeada },
    (actual, cambio: { casilla: CasillaSemana; marcada: boolean }) => ({ ...actual, [cambio.casilla]: cambio.marcada }),
  );
  const [, iniciar] = useTransition();

  function alternar(casilla: CasillaSemana) {
    const marcada = !casillas[casilla];
    iniciar(async () => {
      marcarOptimista({ casilla, marcada });
      try {
        await marcarCasilla(fila.id, casilla, marcada);
      } catch {
        window.alert("No se pudo guardar la casilla. Revisa tu conexión e inténtalo de nuevo.");
      }
    });
  }

  const noActivo = fila.atleta && fila.atleta.estado !== "activo";

  return (
    <li className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:gap-4">
      <div className="min-w-0 md:w-56 md:shrink-0">
        <Link href={`/atletas/${fila.atleta?.id}`} className="font-medium hover:underline">
          {fila.atleta?.nombre}
        </Link>
        {noActivo && <span className="ml-2 text-xs text-muted-foreground">({fila.atleta?.estado})</span>}
      </div>
      <div className="grid grid-cols-2 gap-2 md:flex md:shrink-0">
        <Casilla
          etiqueta="Analizada"
          marcada={casillas.analizada}
          fecha={casillas.analizada ? fechaCorta(fila.fecha_analisis) : ""}
          onClick={() => alternar("analizada")}
        />
        <Casilla
          etiqueta="Planeada"
          marcada={casillas.planeada}
          fecha={casillas.planeada ? fechaCorta(fila.fecha_plan) : ""}
          onClick={() => alternar("planeada")}
        />
      </div>
      <Nota filaId={fila.id} inicial={fila.nota ?? ""} nombre={fila.atleta?.nombre ?? ""} />
    </li>
  );
}

function Casilla({
  etiqueta,
  marcada,
  fecha,
  onClick,
}: {
  etiqueta: string;
  marcada: boolean;
  fecha: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={marcada}
      onClick={onClick}
      className={cn(
        "flex min-h-11 items-center gap-2 rounded-lg border px-3 text-left text-sm transition-colors md:w-36",
        marcada
          ? "border-primary bg-primary/10 font-medium text-foreground"
          : "border-dashed text-muted-foreground hover:bg-muted",
      )}
    >
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded border",
          marcada ? "border-primary bg-primary text-primary-foreground" : "border-input",
        )}
        aria-hidden
      >
        {marcada && <Check className="size-3.5" strokeWidth={3} />}
      </span>
      <span className="flex flex-col leading-tight">
        {etiqueta}
        {fecha && <span className="text-xs font-normal text-muted-foreground">{fecha}</span>}
      </span>
    </button>
  );
}

/** Nota corta de la semana: se guarda al salir del campo o con Enter. */
function Nota({ filaId, inicial, nombre }: { filaId: string; inicial: string; nombre: string }) {
  const guardada = useRef(inicial);
  const [estado, setEstado] = useState<"" | "guardando" | "guardada" | "error">("");
  const [, iniciar] = useTransition();

  function guardar(valor: string) {
    if (valor.trim() === guardada.current.trim()) return;
    setEstado("guardando");
    iniciar(async () => {
      try {
        await guardarNota(filaId, valor);
        guardada.current = valor;
        setEstado("guardada");
      } catch {
        setEstado("error");
      }
    });
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <Input
        defaultValue={inicial}
        maxLength={500}
        placeholder="Nota de la semana"
        aria-label={`Nota de la semana de ${nombre}`}
        className="h-9"
        onBlur={(e) => guardar(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            guardar(e.currentTarget.value);
          }
        }}
      />
      {estado && (
        <span className={cn("text-xs", estado === "error" ? "text-destructive" : "text-muted-foreground")} role="status">
          {estado === "guardando" ? "Guardando…" : estado === "guardada" ? "Nota guardada" : "No se pudo guardar la nota."}
        </span>
      )}
    </div>
  );
}
