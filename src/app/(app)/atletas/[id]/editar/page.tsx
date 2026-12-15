import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FormularioAtleta } from "@/components/atletas/formulario-atleta";
import { obtenerFicha } from "@/lib/datos/atletas";
import { hoyEnColombia } from "@/lib/fechas";
import { actualizarAtleta } from "../../acciones";

export const metadata: Metadata = { title: "Editar atleta" };

export default function EditarAtleta({ params }: PageProps<"/atletas/[id]/editar">) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/atletas/[id]/editar">["params"] }) {
  const { id } = await params;
  const ficha = await obtenerFicha(id);
  if (!ficha) notFound();

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Editar: {ficha.atleta.nombre}</h1>
      <FormularioAtleta
        accion={actualizarAtleta.bind(null, id)}
        atleta={ficha.atleta}
        hoy={hoyEnColombia()}
        urlCancelar={`/atletas/${id}`}
      />
    </>
  );
}
