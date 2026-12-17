import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BorrarAnalisis } from "@/components/cuadrantes/borrar-analisis";
import { FichaAnalisis } from "@/components/cuadrantes/ficha-analisis";
import { tipoDe } from "@/components/cuadrantes/textos";
import { analisisCuadrantesDe, atletaParaCuadrantes, conImagenes } from "@/lib/datos/cuadrantes";

export const metadata: Metadata = { title: "Análisis por cuadrantes" };

export default function VerAnalisis({ params }: PageProps<"/atletas/[id]/cuadrantes/[analisis]">) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/atletas/[id]/cuadrantes/[analisis]">["params"] }) {
  const { id, analisis: analisisId } = await params;
  const [atleta, todos] = await Promise.all([atletaParaCuadrantes(id), analisisCuadrantesDe(id)]);
  const elegido = todos.find((a) => a.id === analisisId);
  if (!atleta || !elegido) notFound();
  const [a] = await conImagenes([elegido]);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/atletas/${id}/cuadrantes`} className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          Tests y cuadrantes · {atleta.nombre}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Cuadrantes · {tipoDe(a)}</h1>
      </div>
      <FichaAnalisis a={a} />
      <div>
        <BorrarAnalisis atletaId={id} id={a.id} conTestFtp={a.test_id !== null} />
      </div>
    </>
  );
}
