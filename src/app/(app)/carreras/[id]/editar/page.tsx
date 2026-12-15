import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FormularioCarrera } from "@/components/carreras/formulario-carrera";
import { obtenerCarrera, opcionesDeAtletas } from "@/lib/datos/carreras";
import { valoresDeCarrera } from "@/lib/validacion/carrera";
import { actualizarCarrera } from "../../acciones";

export const metadata: Metadata = { title: "Editar carrera" };

export default function EditarCarrera({ params, searchParams }: PageProps<"/carreras/[id]/editar">) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
        <Contenido params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Contenido({
  params,
  searchParams,
}: {
  params: PageProps<"/carreras/[id]/editar">["params"];
  searchParams: PageProps<"/carreras/[id]/editar">["searchParams"];
}) {
  const [{ id }, consulta] = await Promise.all([params, searchParams]);
  const [carrera, atletas] = await Promise.all([obtenerCarrera(id), opcionesDeAtletas()]);
  if (!carrera) notFound();

  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">
        {carrera.estado === "planeada" ? "Completar o editar" : "Editar"}: {carrera.nombre}
      </h1>
      {consulta.aviso === "segmentos" && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          La carrera se creó, pero no se pudieron guardar los tiempos por segmento. Revísalos y guarda de nuevo.
        </p>
      )}
      <FormularioCarrera
        accion={actualizarCarrera.bind(null, id)}
        atletas={atletas}
        inicial={valoresDeCarrera(carrera)}
        editando
        urlCancelar={`/carreras/${id}`}
      />
    </>
  );
}
