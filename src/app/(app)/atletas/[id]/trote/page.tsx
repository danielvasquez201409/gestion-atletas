import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Analizador } from "@/components/bikefit/analizador";
import { EditorRangosTrote } from "@/components/bikefit/editor-rangos-trote";
import { GuiaGrabacionTrote } from "@/components/bikefit/guia-grabacion-trote";
import { nombreDeAtleta, rangosTrote } from "@/lib/datos/bikefit";
import { hoyEnColombia } from "@/lib/fechas";

export const metadata: Metadata = { title: "Análisis de video · Trote" };

export default function AnalisisTrote({ params }: PageProps<"/atletas/[id]/trote">) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/atletas/[id]/trote">["params"] }) {
  const { id } = await params;
  const [nombre, rangos] = await Promise.all([nombreDeAtleta(id), rangosTrote()]);
  if (!nombre) notFound();

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/atletas/${id}#tests`} className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          {nombre}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Análisis de video · Trote</h1>
        <p className="text-sm text-muted-foreground">
          Mejor desde el computador. En cinta o en la calle, con la cámara quieta. Se guarda como test técnico de trote.
        </p>
      </div>

      <details className="rounded-xl border bg-card p-4">
        <summary className="cursor-pointer text-sm font-medium">Cómo grabar el video</summary>
        <div className="mt-3">
          <GuiaGrabacionTrote />
        </div>
      </details>

      <Analizador deporte="trote" atletaId={id} nombre={nombre} rangos={rangos} hoy={hoyEnColombia()} />

      <details className="rounded-xl border bg-card p-4">
        <summary className="cursor-pointer text-sm font-medium">Rangos de referencia</summary>
        <div className="mt-3">
          <EditorRangosTrote rangos={rangos} />
        </div>
      </details>
    </>
  );
}
