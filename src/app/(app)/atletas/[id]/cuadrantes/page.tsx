import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { HistoricoCuadrantes } from "@/components/cuadrantes/historico-cuadrantes";
import { analisisCuadrantesDe, atletaParaCuadrantes } from "@/lib/datos/cuadrantes";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Tests y cuadrantes" };

export default function Cuadrantes({ params }: PageProps<"/atletas/[id]/cuadrantes">) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/atletas/[id]/cuadrantes">["params"] }) {
  const { id } = await params;
  const [atleta, analisis] = await Promise.all([atletaParaCuadrantes(id), analisisCuadrantesDe(id)]);
  if (!atleta) notFound();

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/atletas/${id}#cuadrantes`} className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          {atleta.nombre}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Tests y cuadrantes</h1>
          <Link href={`/atletas/${id}/cuadrantes/nuevo`} className={cn(buttonVariants({ size: "sm" }), "gap-1.5")}>
            <Plus aria-hidden />
            Nuevo análisis
          </Link>
        </div>
        <p className="text-sm text-muted-foreground">
          Análisis por cuadrantes de Coggan: fuerza en el pedal contra velocidad del pedal, con el cruce en el FTP y la cadencia
          de umbral. Se hace con el .fit de un test de FTP, una carrera o un entrenamiento.
        </p>
      </div>
      <HistoricoCuadrantes atletaId={id} analisis={analisis} />
    </>
  );
}
