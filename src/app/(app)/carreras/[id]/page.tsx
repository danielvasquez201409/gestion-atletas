import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, Flag, Pencil, Trash2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BotonAccion } from "@/components/atletas/controles-ficha";
import { InsigniaCarrera } from "@/components/carreras/insignia-carrera";
import { obtenerCarrera, type DetalleCarrera } from "@/lib/datos/carreras";
import { formatearFechaLarga } from "@/lib/fechas";
import { ordenarSegmentos } from "@/lib/opciones";
import { desdeIntervalo, formatearTiempo } from "@/lib/tiempos";
import { cn } from "@/lib/utils";
import { eliminarCarrera } from "../acciones";

export const metadata: Metadata = { title: "Carrera" };

export default function PaginaCarrera({ params }: PageProps<"/carreras/[id]">) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <Link href="/carreras" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Carreras
      </Link>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando carrera…</p>}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/carreras/[id]">["params"] }) {
  const { id } = await params;
  const carrera = await obtenerCarrera(id);
  if (!carrera) notFound();
  const planeada = carrera.estado === "planeada";

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{carrera.nombre}</h1>
            <InsigniaCarrera estado={carrera.estado} />
          </div>
          <p className="text-sm text-muted-foreground">
            {formatearFechaLarga(carrera.fecha)}
            {carrera.lugar && ` · ${carrera.lugar}`}
          </p>
          {carrera.atleta && (
            <Link href={`/atletas/${carrera.atleta.id}`} className="w-fit text-sm font-medium text-primary hover:underline">
              {carrera.atleta.nombre}
            </Link>
          )}
        </div>
        <div className="flex gap-2">
          <Link
            href={`/carreras/${carrera.id}/editar`}
            className={cn(buttonVariants({ variant: planeada ? "default" : "outline" }), "gap-1.5")}
          >
            {planeada ? <Flag aria-hidden /> : <Pencil aria-hidden />}
            {planeada ? "Registrar resultado" : "Editar"}
          </Link>
          <BotonAccion
            variant="outline"
            size="icon"
            aria-label="Borrar carrera"
            accion={eliminarCarrera.bind(null, carrera.id)}
            irA="/carreras"
            confirmar={`¿Borrar la carrera «${carrera.nombre}» con todos sus tiempos? No se puede deshacer.`}
          >
            <Trash2 aria-hidden />
          </BotonAccion>
        </div>
      </div>

      <Resultado carrera={carrera} />
      <Detalles carrera={carrera} />
    </>
  );
}

function Dato({ etiqueta, valor, className }: { etiqueta: string; valor: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="text-sm whitespace-pre-wrap">{valor || <span className="text-muted-foreground">—</span>}</dd>
    </div>
  );
}

function Resultado({ carrera }: { carrera: DetalleCarrera }) {
  const resultado = desdeIntervalo(carrera.resultado);
  const segmentos = ordenarSegmentos(carrera.tipo, carrera.segmentos)
    .map((s) => ({ valor: s.segmento, etiqueta: s.etiqueta, segundos: desdeIntervalo(s.tiempo) }))
    .filter((s): s is { valor: typeof s.valor; etiqueta: string; segundos: number } => s.segundos !== null);
  const suma = segmentos.reduce((total, s) => total + s.segundos, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Resultado</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">Tiempo oficial</dt>
            <dd className="font-mono text-2xl font-bold tabular-nums">
              {resultado !== null ? formatearTiempo(resultado) : <span className="text-base font-normal text-muted-foreground">Pendiente</span>}
            </dd>
          </div>
          <Dato etiqueta="Posición en categoría" valor={carrera.posicion_categoria && `${carrera.posicion_categoria}.º`} />
          <Dato etiqueta="Posición general" valor={carrera.posicion_general && `${carrera.posicion_general}.º`} />
          <Dato etiqueta="Objetivo para esta carrera" valor={carrera.objetivo_previo} className="sm:col-span-3" />
        </dl>

        {segmentos.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Tiempos por segmento</p>
            <ul className={cn("grid grid-cols-2 gap-2", segmentos.length > 3 ? "sm:grid-cols-5" : "sm:grid-cols-3")}>
              {segmentos.map((s) => (
                <li key={s.valor} className="rounded-lg border p-2.5">
                  <p className="text-xs text-muted-foreground">{s.etiqueta}</p>
                  <p className="font-mono font-semibold tabular-nums">{formatearTiempo(s.segundos)}</p>
                </li>
              ))}
            </ul>
            {resultado !== null && segmentos.length > 1 && suma !== resultado && (
              <p className="text-xs text-muted-foreground">
                Suma de segmentos: {formatearTiempo(suma)} (diferencia con el oficial:{" "}
                {formatearTiempo(Math.abs(resultado - suma))}).
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Detalles({ carrera }: { carrera: DetalleCarrera }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Detalles</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Dato etiqueta="Tipo" valor={carrera.tipo} />
          <Dato etiqueta="Distancia" valor={carrera.distancia} />
          <Dato etiqueta="Clima" valor={carrera.clima} />
          <Dato etiqueta="Terreno" valor={carrera.terreno} />
          <Dato etiqueta="Nutrición" valor={carrera.nutricion} className="sm:col-span-2" />
          <Dato etiqueta="Notas" valor={carrera.notas} className="sm:col-span-2" />
        </dl>
      </CardContent>
    </Card>
  );
}
