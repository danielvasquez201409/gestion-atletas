import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { controlDeTests, type FilaControlTests } from "@/lib/datos/tests";
import { hoyEnColombia, type FechaISO } from "@/lib/fechas";
import { TESTS, estadoTest, formatearAntiguedad, prioridad, type EstadoTest, type TipoTest } from "@/lib/tests";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Control de tests" };

/** Columnas en orden de deporte: natación, ciclismo, trote. */
const COLUMNAS: { tipo: TipoTest; corta: string }[] = [
  { tipo: "css", corta: "CSS" },
  { tipo: "tecnico_natacion", corta: "Téc. natación" },
  { tipo: "ftp", corta: "FTP" },
  { tipo: "bikefit", corta: "Bikefit" },
  { tipo: "5k", corta: "5 km" },
  { tipo: "tecnico_trote", corta: "Téc. trote" },
];

export default function ControlTests() {
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Link href="/atletas" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          Atletas
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Control de tests</h1>
        <p className="text-sm text-muted-foreground">
          Atletas activos y cuánto lleva cada test sin actualizarse. CSS, FTP y 5 km vencen a las 8 semanas; los
          técnicos, a las 20. Primero los más atrasados.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando tests…</p>}>
        <Tabla />
      </Suspense>
    </div>
  );
}

function Celda({ estado }: { estado: EstadoTest }) {
  const texto = estado.estado === "sin_registro" ? "—" : formatearAntiguedad(estado.dias);
  return (
    <span
      className={cn(
        "inline-flex rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        estado.estado === "sin_registro" && "text-muted-foreground",
        estado.estado === "al_dia" && "bg-primary/10 text-primary",
        estado.estado === "por_vencer" && "bg-amber-500/15 text-amber-700 dark:text-amber-400",
        estado.estado === "vencido" && "bg-destructive/10 text-destructive",
      )}
      title={
        estado.estado === "sin_registro"
          ? "Nunca se ha registrado"
          : estado.estado === "vencido"
            ? `Venció hace ${formatearAntiguedad(-estado.diasParaVencer)}`
            : `Vence en ${formatearAntiguedad(estado.diasParaVencer)}`
      }
    >
      {texto}
    </span>
  );
}

const estadosDe = (fila: FilaControlTests, hoy: FechaISO) =>
  COLUMNAS.map((c) => ({ ...c, estado: estadoTest(c.tipo, fila.ultimos[c.tipo], hoy) }));

async function Tabla() {
  await connection();
  const hoy = hoyEnColombia();
  const filas = (await controlDeTests())
    .map((fila) => {
      const estados = estadosDe(fila, hoy);
      const pendientes = estados.filter((e) => e.estado.estado === "vencido" || e.estado.estado === "sin_registro").length;
      return { fila, estados, pendientes, peor: Math.max(...estados.map((e) => prioridad(e.estado))) };
    })
    .sort((a, b) => b.pendientes - a.pendientes || b.peor - a.peor || a.fila.nombre.localeCompare(b.fila.nombre, "es"));

  if (filas.length === 0) {
    return <p className="text-sm text-muted-foreground">No hay atletas activos.</p>;
  }
  const alDia = filas.filter((f) => f.pendientes === 0).length;

  return (
    <>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>Tiempo desde el último test:</span>
        <span className="rounded-md bg-primary/10 px-2 py-0.5 text-primary">al día</span>
        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-700 dark:text-amber-400">vence en menos de 2 semanas</span>
        <span className="rounded-md bg-destructive/10 px-2 py-0.5 text-destructive">vencido</span>
        <span>— sin registrar</span>
      </p>
      <p className="text-sm">
        {alDia === filas.length
          ? "Todos los atletas activos tienen sus tests al día."
          : `${filas.length - alDia} de ${filas.length} atletas tienen tests vencidos o sin registrar.`}
      </p>

      {/* Celular: una tarjeta por atleta */}
      <ul className="flex flex-col gap-3 lg:hidden">
        {filas.map(({ fila, estados }) => (
          <li key={fila.id}>
            <Card size="sm">
              <CardContent className="flex flex-col gap-2">
                <Link href={`/atletas/${fila.id}#tests`} className="font-medium hover:underline">
                  {fila.nombre}
                </Link>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
                  {estados.map((e) => (
                    <div key={e.tipo} className="flex items-center justify-between gap-2">
                      <dt className="text-muted-foreground">{e.corta}</dt>
                      <dd>
                        <Celda estado={e.estado} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      {/* Computador: tabla */}
      <Card className="hidden min-w-0 lg:block">
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Atleta</th>
                {COLUMNAS.map((c) => (
                  <th key={c.tipo} className="px-2 py-2 font-medium" title={TESTS[c.tipo].etiqueta}>
                    {c.corta}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {filas.map(({ fila, estados }) => (
                <tr key={fila.id}>
                  <td className="py-2 pr-3">
                    <Link href={`/atletas/${fila.id}#tests`} className="font-medium hover:underline">
                      {fila.nombre}
                    </Link>
                  </td>
                  {estados.map((e) => (
                    <td key={e.tipo} className="px-2 py-2">
                      <Celda estado={e.estado} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </>
  );
}
