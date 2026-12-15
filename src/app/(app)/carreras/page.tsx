import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Campo, Selector } from "@/components/formulario/campos";
import { InsigniaCarrera } from "@/components/carreras/insignia-carrera";
import { listarCarreras, opcionesDeAtletas, type CarreraEnLista } from "@/lib/datos/carreras";
import { esIdValido } from "@/lib/datos/atletas";
import { formatearFechaCorta, hoyEnColombia, partesFecha } from "@/lib/fechas";
import { TIPOS_CARRERA } from "@/lib/opciones";
import { desdeIntervalo, formatearTiempo } from "@/lib/tiempos";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Carreras" };

export default function Carreras({ searchParams }: PageProps<"/carreras">) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Carreras</h1>
        <Link href="/carreras/nueva" className={cn(buttonVariants({ size: "lg" }), "gap-1.5")}>
          <Plus aria-hidden />
          Nueva carrera
        </Link>
      </div>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando carreras…</p>}>
        <ListaCarreras searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const texto = (valor: string | string[] | undefined) => (typeof valor === "string" ? valor.trim() : "");
const fechaOVacio = (valor: string) => {
  try {
    partesFecha(valor);
    return valor;
  } catch {
    return "";
  }
};

async function ListaCarreras({ searchParams }: { searchParams: PageProps<"/carreras">["searchParams"] }) {
  const p = await searchParams;
  const filtros = {
    atletaId: esIdValido(texto(p.atleta)) ? texto(p.atleta) : "",
    tipo: (TIPOS_CARRERA as readonly string[]).includes(texto(p.tipo)) ? texto(p.tipo) : "",
    desde: fechaOVacio(texto(p.desde)),
    hasta: fechaOVacio(texto(p.hasta)),
  };
  const [carreras, atletas] = await Promise.all([listarCarreras(filtros), opcionesDeAtletas()]);
  const hoy = hoyEnColombia();
  const hayFiltros = Object.values(filtros).some(Boolean);

  // Próximas: planeadas desde hoy, la más cercana primero. El resto, de la más reciente a la más antigua.
  const proximas = carreras.filter((c) => c.estado === "planeada" && c.fecha >= hoy).reverse();
  const anteriores = carreras.filter((c) => !proximas.includes(c));

  return (
    <>
      {/* Filtros: formulario GET normal, funciona sin JavaScript. */}
      <form role="search" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto] lg:items-end">
        <Campo etiqueta="Atleta" htmlFor="f-atleta">
          <Selector
            id="f-atleta"
            name="atleta"
            vacio="Todos"
            opciones={atletas.map((a) => ({ valor: a.id, etiqueta: a.nombre }))}
            defaultValue={filtros.atletaId}
          />
        </Campo>
        <Campo etiqueta="Tipo" htmlFor="f-tipo">
          <Selector id="f-tipo" name="tipo" vacio="Todos" opciones={TIPOS_CARRERA} defaultValue={filtros.tipo} />
        </Campo>
        <Campo etiqueta="Desde" htmlFor="f-desde">
          <Input id="f-desde" name="desde" type="date" defaultValue={filtros.desde} className="h-9" />
        </Campo>
        <Campo etiqueta="Hasta" htmlFor="f-hasta">
          <Input id="f-hasta" name="hasta" type="date" defaultValue={filtros.hasta} className="h-9" />
        </Campo>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
          <Button type="submit" className="h-9 flex-1 lg:flex-none">
            Filtrar
          </Button>
          {hayFiltros && (
            <Link href="/carreras" className={cn(buttonVariants({ variant: "ghost" }), "h-9")}>
              Limpiar
            </Link>
          )}
        </div>
      </form>

      {carreras.length === 0 ? (
        <Card className="px-4 py-8 text-center text-sm text-muted-foreground">
          {hayFiltros
            ? "No hay carreras con estos filtros."
            : "Todavía no hay carreras. Crea la primera con «Nueva carrera»."}
        </Card>
      ) : (
        <>
          {proximas.length > 0 && <Grupo titulo="Próximas" carreras={proximas} />}
          {anteriores.length > 0 && (
            <Grupo titulo={proximas.length ? "Anteriores" : "Carreras"} carreras={anteriores} />
          )}
        </>
      )}
      <p className="text-xs text-muted-foreground">
        {carreras.length} {carreras.length === 1 ? "carrera" : "carreras"}
      </p>
    </>
  );
}

function Grupo({ titulo, carreras }: { titulo: string; carreras: CarreraEnLista[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold text-muted-foreground">{titulo}</h2>
      <Card className="gap-0 py-0">
        <ul className="divide-y">
          {carreras.map((c) => (
            <li key={c.id}>
              <FilaCarrera carrera={c} />
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

function FilaCarrera({ carrera: c }: { carrera: CarreraEnLista }) {
  const resultado = desdeIntervalo(c.resultado);
  return (
    <Link href={`/carreras/${c.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50">
      <div className="w-16 shrink-0 text-xs text-muted-foreground">{formatearFechaCorta(c.fecha)}</div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{c.nombre}</p>
        <p className="truncate text-sm text-muted-foreground">
          {[c.atleta?.nombre, c.tipo, c.distancia].filter(Boolean).join(" · ")}
        </p>
      </div>
      {resultado !== null ? (
        <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">{formatearTiempo(resultado)}</span>
      ) : (
        <InsigniaCarrera estado={c.estado} />
      )}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
