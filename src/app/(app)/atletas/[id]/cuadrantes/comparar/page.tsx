import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { FichaAnalisis } from "@/components/cuadrantes/ficha-analisis";
import { avisoComparacion } from "@/lib/cuadrantes";
import { analisisCuadrantesDe, atletaParaCuadrantes, conImagenes } from "@/lib/datos/cuadrantes";

export const metadata: Metadata = { title: "Comparar análisis por cuadrantes" };

export default function Comparar({ params, searchParams }: PageProps<"/atletas/[id]/cuadrantes/comparar">) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5">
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
  params: PageProps<"/atletas/[id]/cuadrantes/comparar">["params"];
  searchParams: PageProps<"/atletas/[id]/cuadrantes/comparar">["searchParams"];
}) {
  const [{ id }, consulta] = await Promise.all([params, searchParams]);
  const [atleta, todos] = await Promise.all([atletaParaCuadrantes(id), analisisCuadrantesDe(id)]);
  if (!atleta) notFound();
  const elegidos = [consulta.a, consulta.b].map((x) => todos.find((t) => t.id === x));
  if (!elegidos[0] || !elegidos[1] || elegidos[0].id === elegidos[1].id) notFound();
  // El más antiguo a la izquierda; las diferencias se muestran en el más reciente.
  const [a, b] = await conImagenes([elegidos[0], elegidos[1]].sort((x, y) => (x.fecha < y.fecha ? -1 : x.fecha > y.fecha ? 1 : 0)));
  const aviso = avisoComparacion(a, b);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/atletas/${id}/cuadrantes`} className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          Tests y cuadrantes · {atleta.nombre}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Comparar análisis</h1>
        <p className="text-sm text-muted-foreground">Entre paréntesis, la diferencia en puntos porcentuales del más reciente respecto al anterior.</p>
      </div>
      {aviso && (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {aviso}
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <FichaAnalisis a={a} />
        <FichaAnalisis a={b} comparar={a} />
      </div>
    </>
  );
}
