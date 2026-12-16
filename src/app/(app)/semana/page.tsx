import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Sheet } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FilaSemana } from "@/components/semana/fila-semana";
import { clienteConSesion } from "@/lib/datos/sesion";
import { crearFilasQueFaltan, filasDeSemana } from "@/lib/datos/semanas";
import { formatearSemana, hoyEnColombia, lunesDeLaSemana } from "@/lib/fechas";
import { esPendiente, resumenSemana, semanaAnterior, semanaPedida, semanaSiguiente } from "@/lib/semanas";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Semana" };

export default function Semana({ searchParams }: PageProps<"/semana">) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Control semanal</h1>
        <Link href="/semana/planilla" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}>
          <Sheet aria-hidden />
          Conectar planilla
        </Link>
      </div>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando la semana…</p>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/semana">["searchParams"] }) {
  const p = await searchParams;
  const supabase = await clienteConSesion();
  const hoy = hoyEnColombia();
  const actual = lunesDeLaSemana(hoy);
  const lunes = semanaPedida(typeof p.semana === "string" ? p.semana : undefined, hoy);
  const esActual = lunes === actual;
  const soloPendientes = p.filtro === "pendientes";

  // Al abrir la semana en curso se crean las filas que falten (no duplica).
  if (esActual) await crearFilasQueFaltan(supabase, hoy);
  const filas = await filasDeSemana(lunes, esActual);
  const resumen = resumenSemana(filas);
  const visibles = soloPendientes ? filas.filter(esPendiente) : filas;

  const url = (semana: string, pendientes: boolean) => {
    const q = new URLSearchParams();
    if (semana !== actual) q.set("semana", semana);
    if (pendientes) q.set("filtro", "pendientes");
    const texto = q.toString();
    return texto ? `/semana?${texto}` : "/semana";
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Link
            href={url(semanaAnterior(lunes), soloPendientes)}
            className={buttonVariants({ variant: "outline", size: "icon" })}
            aria-label="Semana anterior"
          >
            <ChevronLeft aria-hidden />
          </Link>
          <div className="min-w-40 px-2 text-center">
            <p className="font-semibold">{formatearSemana(lunes)}</p>
            <p className="text-xs text-muted-foreground">{esActual ? "Esta semana" : lunes.slice(0, 4)}</p>
          </div>
          {esActual ? (
            <span className={cn(buttonVariants({ variant: "outline", size: "icon" }), "pointer-events-none opacity-40")} aria-hidden>
              <ChevronRight />
            </span>
          ) : (
            <Link
              href={url(semanaSiguiente(lunes), soloPendientes)}
              className={buttonVariants({ variant: "outline", size: "icon" })}
              aria-label="Semana siguiente"
            >
              <ChevronRight aria-hidden />
            </Link>
          )}
          {!esActual && (
            <Link href={url(actual, soloPendientes)} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "ml-1")}>
              Ir a esta semana
            </Link>
          )}
        </div>

        <nav aria-label="Filtrar filas" className="flex gap-1 rounded-lg bg-muted p-1">
          {[
            { pendientes: false, etiqueta: `Todos (${resumen.total})` },
            { pendientes: true, etiqueta: `Pendientes (${resumen.pendientes})` },
          ].map((f) => (
            <Link
              key={f.etiqueta}
              href={url(lunes, f.pendientes)}
              aria-current={f.pendientes === soloPendientes ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1 text-sm font-medium transition-colors",
                f.pendientes === soloPendientes ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {f.etiqueta}
            </Link>
          ))}
        </nav>
      </div>

      {resumen.total > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <Progreso etiqueta="Analizadas" valor={resumen.analizadas} total={resumen.total} />
          <Progreso etiqueta="Planeadas" valor={resumen.planeadas} total={resumen.total} />
        </div>
      )}

      {visibles.length === 0 ? (
        <Card className="px-4 py-8 text-center text-sm text-muted-foreground">
          {resumen.total === 0
            ? esActual
              ? "No hay atletas activos esta semana."
              : "No hay registros de esta semana."
            : "¡Todo al día! No quedan pendientes en esta semana."}
        </Card>
      ) : (
        <Card className="gap-0 py-0">
          <ul className="divide-y">
            {visibles.map((fila) => (
              <FilaSemana key={fila.id} fila={fila} />
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

function Progreso({ etiqueta, valor, total }: { etiqueta: string; valor: number; total: number }) {
  const porcentaje = total ? Math.round((valor / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border bg-card p-3">
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-muted-foreground">{etiqueta}</span>
        <span className="font-semibold tabular-nums">
          {valor} de {total}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={porcentaje} aria-valuemin={0} aria-valuemax={100} aria-label={etiqueta}>
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${porcentaje}%` }} />
      </div>
    </div>
  );
}
