import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Plus, Search, Send, Timer } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InsigniaEstado } from "@/components/atletas/insignia-estado";
import { listarAtletas, type FiltroEstado } from "@/lib/datos/atletas";
import { contarRegistrosPorRevisar } from "@/lib/datos/invitaciones";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Atletas" };

const FILTROS: { valor: FiltroEstado; etiqueta: string }[] = [
  { valor: "activos", etiqueta: "Activos" },
  { valor: "inactivos", etiqueta: "Inactivos" },
  { valor: "todos", etiqueta: "Todos" },
];

export default function Atletas({ searchParams }: PageProps<"/atletas">) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Atletas</h1>
        <div className="flex flex-wrap justify-end gap-2">
          <Link href="/atletas/tests" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "gap-1.5")}>
            <Timer aria-hidden />
            Tests
          </Link>
          <Link href="/atletas/invitaciones" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "gap-1.5")}>
            <Send aria-hidden />
            Invitar
          </Link>
          <Link href="/atletas/nuevo" className={cn(buttonVariants({ size: "lg" }), "gap-1.5")}>
            <Plus aria-hidden />
            Nuevo atleta
          </Link>
        </div>
      </div>
      <Suspense fallback={null}>
        <AvisoRegistros />
      </Suspense>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando atletas…</p>}>
        <ListaAtletas searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ListaAtletas({ searchParams }: { searchParams: PageProps<"/atletas">["searchParams"] }) {
  const parametros = await searchParams;
  const texto = typeof parametros.q === "string" ? parametros.q : "";
  const estado: FiltroEstado = FILTROS.some((f) => f.valor === parametros.estado)
    ? (parametros.estado as FiltroEstado)
    : "activos";
  const atletas = await listarAtletas({ texto, estado });

  return (
    <>
      {/* Búsqueda y filtro: un formulario GET normal, funciona sin JavaScript. */}
      <form className="flex flex-col gap-3 sm:flex-row sm:items-center" role="search">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            name="q"
            type="search"
            defaultValue={texto}
            placeholder="Buscar por nombre"
            aria-label="Buscar por nombre"
            className="h-9 pl-8"
          />
          <input type="hidden" name="estado" value={estado} />
        </div>
        <nav aria-label="Filtrar por estado" className="flex gap-1 rounded-lg bg-muted p-1">
          {FILTROS.map((f) => {
            const parametrosFiltro = new URLSearchParams({ ...(texto ? { q: texto } : {}), estado: f.valor });
            return (
              <Link
                key={f.valor}
                href={`/atletas?${parametrosFiltro}`}
                aria-current={f.valor === estado ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1 text-sm font-medium transition-colors",
                  f.valor === estado ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f.etiqueta}
              </Link>
            );
          })}
        </nav>
      </form>

      {atletas.length === 0 ? (
        <Card className="px-4 py-8 text-center text-sm text-muted-foreground">
          {texto
            ? `No hay atletas que coincidan con «${texto}».`
            : estado === "inactivos"
              ? "No hay atletas inactivos."
              : "Todavía no hay atletas. Crea el primero con «Nuevo atleta»."}
        </Card>
      ) : (
        <Card className="gap-0 py-0">
          <ul className="divide-y">
            {atletas.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/atletas/${a.id}`}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{a.nombre}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {[a.disciplina_principal, a.nivel].filter(Boolean).join(" · ") || "Sin disciplina"}
                    </p>
                  </div>
                  <InsigniaEstado estado={a.estado} />
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="text-xs text-muted-foreground">
        {atletas.length} {atletas.length === 1 ? "atleta" : "atletas"}
      </p>
    </>
  );
}

/** Aviso cuando hay registros de atletas esperando revisión. */
async function AvisoRegistros() {
  const cantidad = await contarRegistrosPorRevisar();
  if (!cantidad) return null;
  return (
    <Link
      href="/atletas/invitaciones"
      className="flex items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2.5 text-sm font-medium hover:bg-primary/10"
    >
      {cantidad === 1 ? "1 atleta llenó su registro" : `${cantidad} atletas llenaron su registro`}: revísalo y crea su ficha
      <ChevronRight className="size-4 shrink-0" aria-hidden />
    </Link>
  );
}
