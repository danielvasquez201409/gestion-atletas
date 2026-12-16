import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, ScanLine } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TablaTroteFrontal, TablaTroteLateral } from "@/components/bikefit/resultados";
import { analisisTrote, nombreDeAtleta } from "@/lib/datos/bikefit";
import { formatearFechaCorta, formatearFechaLarga } from "@/lib/fechas";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Análisis de trote" };

export default function VerAnalisisTrote({ params }: PageProps<"/atletas/[id]/trote/[analisis]">) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/atletas/[id]/trote/[analisis]">["params"] }) {
  const { id, analisis: analisisId } = await params;
  const [nombre, a] = await Promise.all([nombreDeAtleta(id), analisisTrote(id, analisisId)]);
  if (!nombre || !a) notFound();
  const { analisis, anterior } = a;
  const fechaAntes = anterior ? formatearFechaCorta(anterior.fecha) : "";

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/atletas/${id}#tests`} className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          {nombre}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            Técnica de trote · {analisis.vista === "lateral" ? "vista lateral" : "vista frontal"}
          </h1>
          <Link href={`/atletas/${id}/trote`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}>
            <ScanLine aria-hidden />
            Nuevo análisis
          </Link>
        </div>
        <p className="text-sm text-muted-foreground">{formatearFechaLarga(a.fecha)}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Resultados</CardTitle>
        </CardHeader>
        <CardContent>
          {analisis.vista === "lateral" ? (
            <TablaTroteLateral
              resumen={analisis.resumen}
              rangos={analisis.rangos}
              anterior={anterior?.analisis.vista === "lateral" ? { fecha: fechaAntes, resumen: anterior.analisis.resumen } : undefined}
            />
          ) : (
            <TablaTroteFrontal
              resumen={analisis.resumen}
              anterior={anterior?.analisis.vista === "frontal" ? { fecha: fechaAntes, resumen: anterior.analisis.resumen } : undefined}
            />
          )}
          {!anterior && <p className="mt-3 text-xs text-muted-foreground">Es el primer análisis con esta vista: el próximo se comparará con este.</p>}
        </CardContent>
      </Card>

      {a.fotos.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Fotos</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {a.fotos.map((f) => (
              <a key={f.ruta} href={f.url} target="_blank" rel="noopener noreferrer" className="overflow-hidden rounded-lg border">
                {/* eslint-disable-next-line @next/next/no-img-element -- enlace temporal firmado de Supabase */}
                <img src={f.url} alt="Foto del análisis" className="w-full" />
              </a>
            ))}
          </CardContent>
        </Card>
      )}

      {a.notas && (
        <Card>
          <CardHeader>
            <CardTitle>Notas</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap">{a.notas}</p>
          </CardContent>
        </Card>
      )}
    </>
  );
}
