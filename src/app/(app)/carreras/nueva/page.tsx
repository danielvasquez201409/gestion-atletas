import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioCarrera } from "@/components/carreras/formulario-carrera";
import { opcionesDeAtletas } from "@/lib/datos/carreras";
import { esIdValido } from "@/lib/datos/atletas";
import { crearCarrera } from "../acciones";

export const metadata: Metadata = { title: "Nueva carrera" };

export default function NuevaCarrera({ searchParams }: PageProps<"/carreras/nueva">) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <h1 className="text-2xl font-bold tracking-tight">Nueva carrera</h1>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Formulario({ searchParams }: { searchParams: PageProps<"/carreras/nueva">["searchParams"] }) {
  const p = await searchParams;
  // Desde la ficha del atleta se llega con ?atleta=<id> y el atleta ya elegido.
  const atletaId = typeof p.atleta === "string" && esIdValido(p.atleta) ? p.atleta : "";
  const atletas = await opcionesDeAtletas();
  return (
    <FormularioCarrera
      accion={crearCarrera}
      atletas={atletas}
      inicial={{ atleta_id: atletaId }}
      editando={false}
      urlCancelar={atletaId ? `/atletas/${atletaId}` : "/carreras"}
    />
  );
}
