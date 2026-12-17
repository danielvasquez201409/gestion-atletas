import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AnalizadorCuadrantes } from "@/components/cuadrantes/analizador-cuadrantes";
import { analisisCuadrantesDe, atletaParaCuadrantes, testsDeReferencia } from "@/lib/datos/cuadrantes";

export const metadata: Metadata = { title: "Nuevo análisis por cuadrantes" };

export default function NuevoAnalisis({ params }: PageProps<"/atletas/[id]/cuadrantes/nuevo">) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/atletas/[id]/cuadrantes/nuevo">["params"] }) {
  const { id } = await params;
  const [atleta, analisis] = await Promise.all([atletaParaCuadrantes(id), analisisCuadrantesDe(id)]);
  if (!atleta) notFound();

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/atletas/${id}/cuadrantes`} className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          Tests y cuadrantes · {atleta.nombre}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Nuevo análisis por cuadrantes</h1>
      </div>
      <AnalizadorCuadrantes atletaId={id} nombre={atleta.nombre} bielaMm={atleta.biela_mm} referencias={testsDeReferencia(analisis)} />
    </>
  );
}
