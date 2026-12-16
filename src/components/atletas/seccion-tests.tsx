import Link from "next/link";
import { Bike, Footprints, ScanLine, Trash2, Waves } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BotonAccion, FormularioTest } from "@/components/atletas/controles-ficha";
import { eliminarTest, registrarTest } from "@/app/(app)/atletas/acciones";
import type { TestAtleta } from "@/lib/datos/tests";
import { formatearFechaCorta, formatearFechaLarga, type FechaISO } from "@/lib/fechas";
import { TESTS, estadoTest, formatearAntiguedad, resumenTest, type EstadoTest, type TipoTest } from "@/lib/tests";
import { cn } from "@/lib/utils";

const DEPORTES = [
  { nombre: "Natación", icono: Waves, tipos: ["css", "tecnico_natacion"] },
  { nombre: "Ciclismo", icono: Bike, tipos: ["ftp", "bikefit"] },
  { nombre: "Trote", icono: Footprints, tipos: ["5k", "tecnico_trote"] },
] as const satisfies readonly { nombre: string; icono: unknown; tipos: readonly TipoTest[] }[];

/** Ruta del análisis de video de cada test técnico que lo tiene. */
const RUTA_VIDEO = { bikefit: "bikefit", tecnico_trote: "trote" } as const;

/** Etiqueta de estado de un test: al día, por vencer, vencido o sin registrar. */
export function InsigniaTest({ estado, className }: { estado: EstadoTest; className?: string }) {
  switch (estado.estado) {
    case "sin_registro":
      return (
        <Badge variant="outline" className={cn("text-muted-foreground", className)}>
          Sin registrar
        </Badge>
      );
    case "al_dia":
      return (
        <Badge variant="secondary" className={className}>
          Al día
        </Badge>
      );
    case "por_vencer":
      return (
        <Badge variant="outline" className={cn("border-amber-500/50 text-amber-700 dark:text-amber-400", className)}>
          {estado.diasParaVencer === 0 ? "Vence hoy" : `Vence en ${formatearAntiguedad(estado.diasParaVencer)}`}
        </Badge>
      );
    case "vencido":
      return (
        <Badge variant="destructive" className={className}>
          Vencido
        </Badge>
      );
  }
}

/** Sección "Tests" de la ficha: estado de cada test, registro e historial. */
export function SeccionTests({ id, tests, hoy }: { id: string; tests: TestAtleta[]; hoy: FechaISO }) {
  const ultimo = (tipo: TipoTest) => tests.find((t) => t.tipo === tipo);
  const pendientes = DEPORTES.flatMap((d) => d.tipos).filter((tipo) => {
    const e = estadoTest(tipo, ultimo(tipo)?.fecha ?? null, hoy).estado;
    return e === "vencido" || e === "sin_registro";
  }).length;

  return (
    <Card id="tests" className="scroll-mt-4">
      <CardHeader>
        <CardTitle>Tests</CardTitle>
        <CardDescription>
          CSS, FTP y 5 km se repiten cada 8 semanas; los técnicos, cada 20.
          {pendientes > 0 && ` ${pendientes} ${pendientes === 1 ? "test vencido o sin registrar" : "tests vencidos o sin registrar"}.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {DEPORTES.map((d) => (
            <div key={d.nombre} className="flex flex-col gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-medium">
                <d.icono className="size-4 text-muted-foreground" aria-hidden />
                {d.nombre}
              </h3>
              {d.tipos.map((tipo) => {
                const t = ultimo(tipo);
                const estado = estadoTest(tipo, t?.fecha ?? null, hoy);
                return (
                  <div key={tipo} className="flex flex-col gap-1 rounded-lg border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                      <p className="text-sm font-medium">{TESTS[tipo].etiqueta}</p>
                      <InsigniaTest estado={estado} />
                    </div>
                    {t && estado.estado !== "sin_registro" ? (
                      <>
                        <p className="text-xs text-muted-foreground">
                          {formatearFechaCorta(t.fecha)} · {estado.dias === 0 ? "hoy" : `hace ${formatearAntiguedad(estado.dias)}`}
                        </p>
                        {resumenTest(t) && <p className="text-sm">{resumenTest(t)}</p>}
                        {!resumenTest(t) && t.notas && <p className="line-clamp-2 text-sm text-muted-foreground">{t.notas}</p>}
                      </>
                    ) : (
                      <p className="text-xs text-muted-foreground">Todavía no hay un test registrado.</p>
                    )}
                    {(tipo === "bikefit" || tipo === "tecnico_trote") && (
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                        <Link href={`/atletas/${id}/${RUTA_VIDEO[tipo]}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-fit gap-1.5")}>
                          <ScanLine aria-hidden />
                          Analizar video
                        </Link>
                        {t?.analisis && (
                          <Link href={`/atletas/${id}/${RUTA_VIDEO[tipo]}/${t.id}`} className="self-center text-sm text-primary hover:underline">
                            Ver último análisis
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <details className="rounded-lg border p-3" open={tests.length === 0}>
          <summary className="cursor-pointer text-sm font-medium">Registrar test</summary>
          <div className="mt-3">
            <FormularioTest accion={registrarTest.bind(null, id)} hoy={hoy} />
          </div>
        </details>

        {tests.length > 0 && (
          <details>
            <summary className="cursor-pointer text-sm font-medium">Historial de tests ({tests.length})</summary>
            <ul className="mt-2 flex flex-col divide-y">
              {tests.map((t) => (
                <li key={t.id} className="flex items-start gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-medium">{TESTS[t.tipo]?.etiqueta ?? t.tipo}</span>
                      <span className="text-muted-foreground"> · {formatearFechaLarga(t.fecha)}</span>
                    </p>
                    {resumenTest(t) && <p className="text-sm">{resumenTest(t)}</p>}
                    {t.notas && <p className="text-sm whitespace-pre-wrap text-muted-foreground">{t.notas}</p>}
                    {t.analisis && (t.tipo === "bikefit" || t.tipo === "tecnico_trote") && (
                      <Link href={`/atletas/${id}/${RUTA_VIDEO[t.tipo]}/${t.id}`} className="text-sm text-primary hover:underline">
                        Ver análisis{t.fotos?.length ? ` y fotos (${t.fotos.length})` : ""}
                      </Link>
                    )}
                  </div>
                  <BotonAccion
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Borrar test ${TESTS[t.tipo]?.etiqueta ?? t.tipo}`}
                    accion={eliminarTest.bind(null, t.id)}
                    confirmar={
                      TESTS[t.tipo]?.actualiza
                        ? "¿Borrar este test? También se borra el umbral que guardó en el historial. No se puede deshacer."
                        : "¿Borrar este test? No se puede deshacer."
                    }
                  >
                    <Trash2 aria-hidden />
                  </BotonAccion>
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardContent>
    </Card>
  );
}
