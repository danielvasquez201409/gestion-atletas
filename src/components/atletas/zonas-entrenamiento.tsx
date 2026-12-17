import { Bike, Footprints, Waves, type LucideIcon } from "lucide-react";
import { FormularioTestCss } from "@/components/atletas/controles-ficha";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { registrarTestCss } from "@/app/(app)/atletas/acciones";
import type { Medida } from "@/lib/datos/atletas";
import { formatearFechaCorta } from "@/lib/fechas";
import { formatearMedida, type TipoMedida } from "@/lib/medidas";
import { cn } from "@/lib/utils";
import { zonasFrecuencia, zonasNatacion, zonasPotencia, zonasRitmoCarrera, type Zona } from "@/lib/zonas";

/** Color de la etiqueta de cada zona: de azul claro (suave) a negro (máxima intensidad). */
const COLOR_ZONA: Record<Zona["numero"], string> = {
  1: "bg-accent text-accent-foreground",
  2: "bg-natacion/25 text-foreground",
  3: "bg-natacion text-white",
  4: "bg-primary text-primary-foreground",
  5: "bg-secondary text-secondary-foreground",
};

/** Valor más reciente de una medida (las medidas llegan de la más nueva a la más vieja). */
function ultima(medidas: Medida[], tipo: TipoMedida) {
  return medidas.find((m) => m.tipo === tipo);
}

function ListaZonas({ titulo, base, zonas }: { titulo: string; base: string; zonas: Zona[] }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium">{titulo}</p>
        <p className="text-xs text-muted-foreground">{base}</p>
      </div>
      <ol className="flex flex-col gap-1">
        {zonas.map((z) => (
          <li key={z.numero} className="flex items-center gap-2 text-sm">
            <span
              className={cn(
                "flex h-6 w-8 shrink-0 items-center justify-center rounded-md text-xs font-bold",
                COLOR_ZONA[z.numero],
              )}
            >
              Z{z.numero}
            </span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{z.nombre}</span>
            <span className="shrink-0 font-medium tabular-nums">{z.rango}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function SinUmbral({ texto }: { texto: string }) {
  return <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">{texto}</p>;
}

function Disciplina({ icono: Icono, titulo, children }: { icono: LucideIcon; titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border p-4">
      <h3 className="flex items-center gap-2 font-semibold">
        <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Icono className="size-4" aria-hidden />
        </span>
        {titulo}
      </h3>
      {children}
    </section>
  );
}

/** Base del cálculo: el umbral usado y su fecha. */
function base(m: Medida) {
  return `${formatearMedida(m.tipo, Number(m.valor))} · ${formatearFechaCorta(m.fecha)}`;
}

/**
 * Zonas de entrenamiento calculadas con los umbrales más recientes:
 * Coggan para bici (potencia y FC) y trote (FC), ritmo para trote y CSS para natación.
 */
export function ZonasEntrenamiento({ id, medidas, hoy }: { id: string; medidas: Medida[]; hoy: string }) {
  const ftp = ultima(medidas, "ftp");
  const fcBici = ultima(medidas, "fc_umbral_bici");
  const fcTrote = ultima(medidas, "fc_umbral_trote");
  const ritmo = ultima(medidas, "ritmo_umbral_carrera");
  const css = ultima(medidas, "ritmo_umbral_natacion");
  const faltaFc = (deporte: string) => `Registra la FC umbral ${deporte} en «Medidas y umbrales» para ver las zonas de frecuencia cardiaca.`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Zonas de entrenamiento</CardTitle>
        <CardDescription>
          Se calculan solas con los umbrales más recientes. Si registras un umbral nuevo, las zonas se actualizan.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 lg:grid-cols-3">
        <Disciplina icono={Bike} titulo="Bici">
          {ftp ? (
            <ListaZonas titulo="Potencia (Coggan)" base={base(ftp)} zonas={zonasPotencia(Number(ftp.valor))} />
          ) : (
            <SinUmbral texto="Registra el FTP en «Medidas y umbrales» para ver las zonas de potencia." />
          )}
          {fcBici ? (
            <ListaZonas titulo="Frecuencia cardiaca (Coggan)" base={base(fcBici)} zonas={zonasFrecuencia(Number(fcBici.valor))} />
          ) : (
            <SinUmbral texto={faltaFc("bici")} />
          )}
          {ftp && (
            <p className="text-xs text-muted-foreground">
              Por encima de Z5 siguen Z6 (capacidad anaeróbica) y Z7 (neuromuscular), para esfuerzos muy cortos.
            </p>
          )}
        </Disciplina>

        <Disciplina icono={Footprints} titulo="Trote">
          {ritmo ? (
            <ListaZonas titulo="Ritmo" base={base(ritmo)} zonas={zonasRitmoCarrera(Number(ritmo.valor))} />
          ) : (
            <SinUmbral texto="Registra el ritmo umbral de carrera en «Medidas y umbrales» para ver las zonas de ritmo." />
          )}
          {fcTrote ? (
            <ListaZonas titulo="Frecuencia cardiaca (Coggan)" base={base(fcTrote)} zonas={zonasFrecuencia(Number(fcTrote.valor))} />
          ) : (
            <SinUmbral texto={faltaFc("trote")} />
          )}
        </Disciplina>

        <Disciplina icono={Waves} titulo="Natación">
          {css ? (
            <ListaZonas titulo="Ritmo por CSS" base={base(css)} zonas={zonasNatacion(Number(css.valor))} />
          ) : (
            <SinUmbral texto="Registra un test de velocidad crítica de nado abajo para ver las zonas." />
          )}
          <details className="border-t pt-3" open={!css}>
            <summary className="cursor-pointer text-sm font-medium">Registrar test de velocidad crítica (CSS)</summary>
            <p className="mt-2 mb-3 text-xs text-muted-foreground">
              400 m y 200 m a máximo esfuerzo sostenido, con descanso completo entre ambos. CSS = (tiempo 400 −
              tiempo 200) ÷ 2. Se guarda como ritmo umbral de natación y en Tests.
            </p>
            <FormularioTestCss accion={registrarTestCss.bind(null, id)} hoy={hoy} />
          </details>
        </Disciplina>
      </CardContent>
    </Card>
  );
}
