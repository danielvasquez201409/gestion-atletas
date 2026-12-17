import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AnalizadorNatacion } from "@/components/bikefit/analizador-natacion";
import { EditorRangosNatacion } from "@/components/bikefit/editor-rangos-natacion";
import { GuiaGrabacionNatacion } from "@/components/bikefit/guia-grabacion-natacion";
import { nombreDeAtleta, rangosNatacion } from "@/lib/datos/bikefit";
import { hoyEnColombia } from "@/lib/fechas";

export const metadata: Metadata = { title: "Análisis de video · Natación" };

export default function AnalisisNatacion({ params }: PageProps<"/atletas/[id]/natacion">) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/atletas/[id]/natacion">["params"] }) {
  const { id } = await params;
  const [nombre, rangos] = await Promise.all([nombreDeAtleta(id), rangosNatacion()]);
  if (!nombre) notFound();

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/atletas/${id}#tests`} className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          {nombre}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Análisis de video · Natación</h1>
        <p className="text-sm text-muted-foreground">
          Mejor desde el computador. Crol. Tú marcas los momentos y los puntos; la app sugiere los puntos y hace las cuentas. Se guarda como test técnico de natación.
        </p>
      </div>

      <details className="rounded-xl border bg-card p-4">
        <summary className="cursor-pointer text-sm font-medium">Cómo grabar el video</summary>
        <div className="mt-3">
          <GuiaGrabacionNatacion />
        </div>
      </details>

      <AnalizadorNatacion atletaId={id} nombre={nombre} rangos={rangos} hoy={hoyEnColombia()} />

      <details className="rounded-xl border bg-card p-4">
        <summary className="cursor-pointer text-sm font-medium">Rangos de referencia</summary>
        <div className="mt-3">
          <EditorRangosNatacion rangos={rangos} />
        </div>
      </details>
    </>
  );
}
