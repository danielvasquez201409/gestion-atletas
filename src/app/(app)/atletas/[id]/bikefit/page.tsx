import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Analizador } from "@/components/bikefit/analizador";
import { EditorRangos } from "@/components/bikefit/editor-rangos";
import { GuiaGrabacion } from "@/components/bikefit/guia-grabacion";
import { nombreDeAtleta, rangosBikefit } from "@/lib/datos/bikefit";
import { hoyEnColombia } from "@/lib/fechas";

export const metadata: Metadata = { title: "Análisis de video · Bici" };

export default function AnalisisBici({ params }: PageProps<"/atletas/[id]/bikefit">) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/atletas/[id]/bikefit">["params"] }) {
  const { id } = await params;
  const [nombre, rangos] = await Promise.all([nombreDeAtleta(id), rangosBikefit()]);
  if (!nombre) notFound();

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/atletas/${id}#tests`} className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          {nombre}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Análisis de video · Bici</h1>
        <p className="text-sm text-muted-foreground">
          Mejor desde el computador. Abre un video lateral o frontal, analiza un tramo de pedaleo y guarda el resultado
          como test de bikefit.
        </p>
      </div>

      <details className="rounded-xl border bg-card p-4">
        <summary className="cursor-pointer text-sm font-medium">Cómo grabar el video</summary>
        <div className="mt-3">
          <GuiaGrabacion />
        </div>
      </details>

      <Analizador deporte="bici" atletaId={id} nombre={nombre} rangos={rangos} hoy={hoyEnColombia()} />

      <details className="rounded-xl border bg-card p-4">
        <summary className="cursor-pointer text-sm font-medium">Rangos de referencia</summary>
        <div className="mt-3">
          <EditorRangos rangos={rangos} />
        </div>
      </details>
    </>
  );
}
