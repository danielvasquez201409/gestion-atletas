import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, ChevronRight, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { InsigniaCarrera } from "@/components/carreras/insignia-carrera";
import { desdeIntervalo, formatearTiempo } from "@/lib/tiempos";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InsigniaEstado } from "@/components/atletas/insignia-estado";
import { ZonasEntrenamiento } from "@/components/atletas/zonas-entrenamiento";
import {
  BotonAccion,
  FormularioLesion,
  FormularioMedida,
  FormularioObjetivo,
  SelectorEstadoLesion,
} from "@/components/atletas/controles-ficha";
import { obtenerFicha, resumenParaBorrar, type Ficha, type Medida } from "@/lib/datos/atletas";
import { BorrarAtleta } from "@/components/atletas/borrar-atleta";
import { SeccionTests } from "@/components/atletas/seccion-tests";
import { testsDeAtleta } from "@/lib/datos/tests";
import { analisisCuadrantesDe } from "@/lib/datos/cuadrantes";
import { SeccionCuadrantes } from "@/components/cuadrantes/seccion-cuadrantes";
import { cobrosDeAtleta } from "@/lib/datos/cobros";
import { ControlEstadoAtleta } from "@/components/pagos/controles-pagos";
import { SeccionPagos } from "@/components/pagos/seccion-pagos";
import { formatearCOP } from "@/lib/moneda";
import { pausarAtleta, reanudarAtleta } from "@/app/(app)/pagos/acciones";
import { calcularEdad, formatearFechaCorta, formatearFechaLarga, formatearSemana, hoyEnColombia, lunesDeLaSemana } from "@/lib/fechas";
import { GRUPOS_MEDIDA, MEDIDAS, formatearMedida, type TipoMedida } from "@/lib/medidas";
import { SEXOS, etiquetaDe } from "@/lib/opciones";
import { cn } from "@/lib/utils";
import {
  inactivarAtleta,
  borrarAtleta,
  cambiarEstadoLesion,
  crearLesion,
  crearObjetivo,
  eliminarLesion,
  eliminarMedida,
  eliminarObjetivo,
  marcarObjetivoPrincipal,
  registrarMedida,
} from "../acciones";

export const metadata: Metadata = { title: "Ficha del atleta" };

export default function FichaAtleta({ params, searchParams }: PageProps<"/atletas/[id]">) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <Link href="/atletas" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Atletas
      </Link>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando ficha…</p>}>
        <Contenido params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Contenido({
  params,
  searchParams,
}: {
  params: PageProps<"/atletas/[id]">["params"];
  searchParams: PageProps<"/atletas/[id]">["searchParams"];
}) {
  const [{ id }, consulta] = await Promise.all([params, searchParams]);
  const [ficha, cobros, resumen, tests, cuadrantes] = await Promise.all([
    obtenerFicha(id),
    cobrosDeAtleta(id),
    resumenParaBorrar(id),
    testsDeAtleta(id),
    analisisCuadrantesDe(id),
  ]);
  if (!ficha || !cobros) notFound();
  const hoy = hoyEnColombia();
  const { atleta } = ficha;

  return (
    <>
      <Encabezado ficha={ficha} hoy={hoy} />
      {consulta.pago === "registrado" && (
        <p role="status" className="rounded-lg bg-primary/10 px-3 py-2 text-sm">
          Pago registrado.
          {typeof consulta.sobrante === "string" && Number(consulta.sobrante) > 0 &&
            ` Sobraron ${formatearCOP(Number(consulta.sobrante))}, que no se guardan como saldo a favor.`}
        </p>
      )}
      {consulta.aviso === "medidas" && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          El atleta se creó, pero no se pudieron guardar las medidas iniciales. Regístralas abajo en «Medidas y umbrales».
        </p>
      )}
      <DatosPersonales ficha={ficha} hoy={hoy} />
      <SeccionPagos atletaId={atleta.id} fechaBaseCobro={atleta.fecha_base_cobro} cobros={cobros} hoy={hoy} />
      <MedidasYUmbrales id={atleta.id} medidas={ficha.medidas} hoy={hoy} />
      <ZonasEntrenamiento id={atleta.id} medidas={ficha.medidas} hoy={hoy} />
      <SeccionTests id={atleta.id} tests={tests} hoy={hoy} />
      <SeccionCuadrantes id={atleta.id} analisis={cuadrantes} bielaMm={atleta.biela_mm === null ? null : Number(atleta.biela_mm)} />
      <Objetivos id={atleta.id} objetivos={ficha.objetivos} />
      <Carreras id={atleta.id} carreras={ficha.carreras} />
      <HistorialSemanal semanas={ficha.semanas} hoy={hoy} />
      <Lesiones id={atleta.id} lesiones={ficha.lesiones} />
      {atleta.notas && (
        <Card>
          <CardHeader>
            <CardTitle>Notas</CardTitle>
          </CardHeader>
          <CardContent className="text-sm whitespace-pre-wrap">{atleta.notas}</CardContent>
        </Card>
      )}
      <BorrarAtleta nombre={atleta.nombre} resumen={resumen} accion={borrarAtleta.bind(null, atleta.id)} />
    </>
  );
}

function Encabezado({ ficha, hoy }: { ficha: Ficha; hoy: string }) {
  const { atleta } = ficha;
  const inactivo = atleta.estado === "inactivo";
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{atleta.nombre}</h1>
          <InsigniaEstado estado={atleta.estado} />
        </div>
        <p className="text-sm text-muted-foreground">
          {[atleta.disciplina_principal, atleta.nivel].filter(Boolean).join(" · ") || "Sin disciplina"} · Con el
          entrenador desde el {formatearFechaLarga(atleta.fecha_inicio)}
        </p>
      </div>
      <div className="relative flex flex-wrap gap-2">
        <Link href={`/atletas/${atleta.id}/editar`} className={cn(buttonVariants({ variant: "outline" }), "gap-1.5")}>
          <Pencil aria-hidden />
          Editar
        </Link>
        {atleta.estado === "activo" && (
          <ControlEstadoAtleta key="pausar" modo="pausar" accion={pausarAtleta.bind(null, atleta.id)} hoy={hoy} />
        )}
        {atleta.estado === "pausado" && (
          <ControlEstadoAtleta key="reanudar" modo="reanudar" accion={reanudarAtleta.bind(null, atleta.id)} hoy={hoy} />
        )}
        {inactivo ? (
          <ControlEstadoAtleta key="reactivar" modo="reactivar" accion={reanudarAtleta.bind(null, atleta.id)} hoy={hoy} />
        ) : (
          <BotonAccion
            variant="outline"
            accion={inactivarAtleta.bind(null, atleta.id)}
            confirmar={`¿Inactivar a ${atleta.nombre}? Conserva todo su historial, pero sale del tablero, del control semanal y de los cobros.`}
          >
            Inactivar
          </BotonAccion>
        )}
      </div>
    </div>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="text-sm">{valor || <span className="text-muted-foreground">—</span>}</dd>
    </div>
  );
}

function DatosPersonales({ ficha, hoy }: { ficha: Ficha; hoy: string }) {
  const a = ficha.atleta;
  const nacimiento = a.fecha_nacimiento
    ? `${formatearFechaLarga(a.fecha_nacimiento)} (${calcularEdad(a.fecha_nacimiento, hoy)} años)`
    : null;
  const emergencia = [a.contacto_emergencia_nombre, a.contacto_emergencia_telefono].filter(Boolean).join(" · ");
  return (
    <Card>
      <CardHeader>
        <CardTitle>Datos personales</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Dato etiqueta="Teléfono o correo" valor={a.contacto} />
          <Dato etiqueta="Fecha de nacimiento" valor={nacimiento} />
          <Dato etiqueta="Sexo" valor={etiquetaDe(SEXOS, a.sexo)} />
          <Dato etiqueta="EPS" valor={a.eps} />
          <Dato etiqueta="Contacto de emergencia" valor={emergencia} />
          <Dato etiqueta="Largo de biela" valor={a.biela_mm ? `${String(a.biela_mm).replace(".", ",")} mm` : null} />
          <Dato
            etiqueta="Autorización de datos"
            valor={
              a.autorizacion_datos && a.fecha_autorizacion ? (
                `Sí, desde el ${formatearFechaLarga(a.fecha_autorizacion)}`
              ) : (
                <span className="text-destructive">Pendiente</span>
              )
            }
          />
        </dl>
      </CardContent>
    </Card>
  );
}

function MedidasYUmbrales({ id, medidas, hoy }: { id: string; medidas: Medida[]; hoy: string }) {
  const porTipo = new Map<TipoMedida, Medida[]>();
  for (const m of medidas) porTipo.set(m.tipo, [...(porTipo.get(m.tipo) ?? []), m]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Medidas y umbrales</CardTitle>
        <CardDescription>Cada cambio se guarda con su fecha. Se muestra el valor más reciente.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {GRUPOS_MEDIDA.map((grupo) => (
          <section key={grupo.titulo} className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">{grupo.titulo}</h3>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {grupo.tipos.map((tipo) => {
                const historial = porTipo.get(tipo) ?? [];
                const actual = historial[0];
                return (
                  <li key={tipo} className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">{MEDIDAS[tipo].etiqueta}</p>
                    {actual ? (
                      <>
                        <p className="text-lg font-semibold">{formatearMedida(tipo, Number(actual.valor))}</p>
                        <p className="text-xs text-muted-foreground">Actualizado el {formatearFechaCorta(actual.fecha)}</p>
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">Sin registro</p>
                    )}
                    {historial.length > 0 && (
                      <details className="mt-2 text-sm">
                        <summary className="cursor-pointer text-xs text-muted-foreground">
                          Historial ({historial.length})
                        </summary>
                        <ul className="mt-2 flex flex-col gap-1">
                          {historial.map((m) => (
                            <li key={m.id} className="flex items-center justify-between gap-2">
                              <span>
                                <span className="text-muted-foreground">{formatearFechaCorta(m.fecha)}:</span>{" "}
                                {formatearMedida(tipo, Number(m.valor))}
                              </span>
                              <BotonAccion
                                variant="ghost"
                                size="icon-xs"
                                aria-label="Borrar este registro"
                                accion={eliminarMedida.bind(null, m.id)}
                                confirmar="¿Borrar este registro del historial? No se puede deshacer."
                              >
                                <Trash2 aria-hidden />
                              </BotonAccion>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <div className="flex flex-col gap-2 border-t pt-4">
          <p className="text-sm font-medium">Registrar un valor nuevo</p>
          <FormularioMedida accion={registrarMedida.bind(null, id)} hoy={hoy} />
        </div>
      </CardContent>
    </Card>
  );
}

function Objetivos({ id, objetivos }: { id: string; objetivos: Ficha["objetivos"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Objetivos deportivos</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {objetivos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin objetivos registrados.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {objetivos.map((o) => (
              <li key={o.id} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {o.descripcion}
                    {o.principal && (
                      <Badge variant="secondary" className="gap-1">
                        <Star className="fill-current" aria-hidden />
                        Principal
                      </Badge>
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {[o.fecha_objetivo && formatearFechaLarga(o.fecha_objetivo), o.meta].filter(Boolean).join(" · ") ||
                      "Sin fecha ni meta"}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  {!o.principal && (
                    <BotonAccion variant="ghost" size="sm" accion={marcarObjetivoPrincipal.bind(null, o.id, id)}>
                      Hacer principal
                    </BotonAccion>
                  )}
                  <BotonAccion
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Borrar objetivo ${o.descripcion}`}
                    accion={eliminarObjetivo.bind(null, o.id)}
                    confirmar={`¿Borrar el objetivo «${o.descripcion}»? No se puede deshacer.`}
                  >
                    <Trash2 aria-hidden />
                  </BotonAccion>
                </div>
              </li>
            ))}
          </ul>
        )}
        <details className="rounded-lg border p-3" open={objetivos.length === 0}>
          <summary className="cursor-pointer text-sm font-medium">Agregar objetivo</summary>
          <div className="mt-3">
            <FormularioObjetivo accion={crearObjetivo.bind(null, id)} hayPrincipal={objetivos.some((o) => o.principal)} />
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

function Lesiones({ id, lesiones }: { id: string; lesiones: Ficha["lesiones"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Antecedentes y lesiones</CardTitle>
        <CardDescription>Solo texto: no se guardan exámenes médicos.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {lesiones.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin lesiones registradas.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {lesiones.map((l) => (
              <li key={l.id} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium">
                    {l.zona}
                    {l.fecha && (
                      <span className="font-normal text-muted-foreground"> · {formatearFechaLarga(l.fecha)}</span>
                    )}
                  </p>
                  {l.descripcion && <p className="text-sm">{l.descripcion}</p>}
                  {l.notas && <p className="text-sm whitespace-pre-wrap text-muted-foreground">{l.notas}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <SelectorEstadoLesion estado={l.estado} cambiar={cambiarEstadoLesion.bind(null, l.id)} />
                  <BotonAccion
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Borrar lesión ${l.zona}`}
                    accion={eliminarLesion.bind(null, l.id)}
                    confirmar={`¿Borrar el registro de «${l.zona}»? No se puede deshacer.`}
                  >
                    <Trash2 aria-hidden />
                  </BotonAccion>
                </div>
              </li>
            ))}
          </ul>
        )}
        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer text-sm font-medium">Agregar lesión o antecedente</summary>
          <div className="mt-3">
            <FormularioLesion accion={crearLesion.bind(null, id)} />
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

function Carreras({ id, carreras }: { id: string; carreras: Ficha["carreras"] }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle>Carreras</CardTitle>
          <CardDescription>En orden cronológico.</CardDescription>
        </div>
        <Link href={`/carreras/nueva?atleta=${id}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1")}>
          <Plus aria-hidden />
          Agregar
        </Link>
      </CardHeader>
      <CardContent>
        {carreras.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin carreras registradas.</p>
        ) : (
          <ol className="flex flex-col divide-y">
            {carreras.map((c) => {
              const resultado = desdeIntervalo(c.resultado);
              const posiciones = [
                c.posicion_categoria && `${c.posicion_categoria}.º categoría`,
                c.posicion_general && `${c.posicion_general}.º general`,
              ].filter(Boolean);
              return (
                <li key={c.id}>
                  <Link href={`/carreras/${c.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50">
                    <span className="w-20 shrink-0 text-xs text-muted-foreground">{formatearFechaCorta(c.fecha)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{c.nombre}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {[c.tipo, c.distancia, ...posiciones].filter(Boolean).join(" · ") || "Sin detalles"}
                      </p>
                    </div>
                    {resultado !== null ? (
                      <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">{formatearTiempo(resultado)}</span>
                    ) : (
                      <InsigniaCarrera estado={c.estado} />
                    )}
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

function HistorialSemanal({ semanas, hoy }: { semanas: Ficha["semanas"]; hoy: string }) {
  const actual = lunesDeLaSemana(hoy);
  // Semanas pasadas a las que les faltó el análisis o el plan.
  const sinCompletar = semanas.filter((s) => s.semana_inicio < actual && (!s.analizada || !s.planeada)).length;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Control semanal</CardTitle>
        <CardDescription>
          Últimas {semanas.length || 12} semanas.
          {sinCompletar > 0 &&
            ` ${sinCompletar} ${sinCompletar === 1 ? "semana pasada quedó" : "semanas pasadas quedaron"} sin análisis o sin plan.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {semanas.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin semanas registradas. Aparecen mientras el atleta está activo.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {semanas.map((s) => {
              const pasada = s.semana_inicio < actual;
              return (
                <li key={s.id} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:gap-4">
                  <Link
                    href={s.semana_inicio === actual ? "/semana" : `/semana?semana=${s.semana_inicio}`}
                    className="w-36 shrink-0 text-sm font-medium hover:underline"
                  >
                    {formatearSemana(s.semana_inicio)}
                    {!pasada && <span className="ml-1 text-xs font-normal text-muted-foreground">(actual)</span>}
                  </Link>
                  <div className="flex gap-4 text-sm">
                    <EstadoCasilla etiqueta="Analizada" hecho={s.analizada} fecha={s.fecha_analisis} alerta={pasada} />
                    <EstadoCasilla etiqueta="Planeada" hecho={s.planeada} fecha={s.fecha_plan} alerta={pasada} />
                  </div>
                  {s.nota && <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{s.nota}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function EstadoCasilla({
  etiqueta,
  hecho,
  fecha,
  alerta,
}: {
  etiqueta: string;
  hecho: boolean;
  fecha: string | null;
  /** Si falta y la semana ya pasó, se marca en rojo. */
  alerta: boolean;
}) {
  return (
    <span
      className={cn("flex items-center gap-1", !hecho && (alerta ? "text-destructive" : "text-muted-foreground"))}
      title={hecho && fecha ? `${etiqueta} el ${formatearFechaLarga(fecha)}` : `Sin ${etiqueta.toLowerCase()}`}
    >
      {hecho ? <Check className="size-4 text-primary" aria-hidden /> : <X className="size-4" aria-hidden />}
      {etiqueta}
      <span className="sr-only">{hecho ? ": sí" : ": no"}</span>
    </span>
  );
}
