import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { CalendarCheck, ChevronRight, ClipboardList, TriangleAlert, Wallet } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Portada } from "@/components/portada";
import { clienteConSesion } from "@/lib/datos/sesion";
import { crearCiclosQueFaltan, datosDePagos } from "@/lib/datos/cobros";
import { crearFilasQueFaltan, filasDeSemana } from "@/lib/datos/semanas";
import { resumenCobros } from "@/lib/cobros";
import { formatearFechaCorta, formatearFechaLarga, formatearSemana, hoyEnColombia, lunesDeLaSemana } from "@/lib/fechas";
import { formatearCOP } from "@/lib/moneda";
import { cn } from "@/lib/utils";

export default function Inicio() {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<Portada />}>
        <PortadaConFecha />
      </Suspense>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando pendientes…</p>}>
        <Tablero />
      </Suspense>
    </div>
  );
}

async function PortadaConFecha() {
  // La fecha de hoy se calcula en cada visita, no al compilar.
  await io();
  return (
    <Portada>
      <p className="min-h-5">Hoy es {formatearFechaLarga(hoyEnColombia())}</p>
    </Portada>
  );
}

async function Tablero() {
  const supabase = await clienteConSesion();
  const hoy = hoyEnColombia();
  const lunes = lunesDeLaSemana(hoy);

  // Al abrir el tablero se crean las filas de la semana y los ciclos que falten (no duplica).
  await Promise.allSettled([crearFilasQueFaltan(supabase, hoy), crearCiclosQueFaltan(supabase, hoy)]);
  const [filas, pagos] = await Promise.all([filasDeSemana(lunes, true), datosDePagos(hoy)]);

  const porAnalizar = filas.filter((f) => !f.analizada);
  const porPlanear = filas.filter((f) => !f.planeada);
  const { porVencer, atrasados } = resumenCobros(pagos.ciclos, pagos.pagosDelMes, hoy);
  const totalAtrasado = atrasados.reduce((t, c) => t + c.saldo, 0);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra icono={ClipboardList} etiqueta="Por analizar" valor={porAnalizar.length} de={filas.length} href="#por-analizar" />
        <Cifra icono={CalendarCheck} etiqueta="Por planear" valor={porPlanear.length} de={filas.length} href="#por-planear" />
        <Cifra
          icono={TriangleAlert}
          etiqueta="Pagos atrasados"
          valor={atrasados.length}
          detalle={atrasados.length ? formatearCOP(totalAtrasado) : undefined}
          alerta={atrasados.length > 0}
          href="#pagos"
        />
        <Cifra icono={Wallet} etiqueta="Vencen en 7 días" valor={porVencer.length} href="#pagos" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <ListaSemana
          id="por-analizar"
          titulo="Por analizar"
          descripcion={`Gráficas de la semana anterior · semana ${formatearSemana(lunes)}`}
          vacio={filas.length ? "Todos analizados esta semana." : "No hay atletas activos."}
          atletas={porAnalizar.map((f) => f.atleta!)}
        />
        <ListaSemana
          id="por-planear"
          titulo="Por planear"
          descripcion="Plan de la siguiente semana"
          vacio={filas.length ? "Todos planeados esta semana." : "No hay atletas activos."}
          atletas={porPlanear.map((f) => f.atleta!)}
        />
      </div>

      <Card id="pagos" className="scroll-mt-20">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>Pagos</CardTitle>
          <Link href="/pagos" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Ver todo
          </Link>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {atrasados.length === 0 && porVencer.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nada atrasado ni por vencer en los próximos 7 días.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {atrasados.map((c) => (
                <FilaPago
                  key={c.id}
                  atleta={c.atleta}
                  detalle={`${c.diasAtraso} ${c.diasAtraso === 1 ? "día" : "días"} de atraso`}
                  monto={c.saldo}
                  alerta
                />
              ))}
              {porVencer.map((c) => (
                <FilaPago
                  key={c.id}
                  atleta={c.atleta}
                  detalle={c.fecha_vencimiento === hoy ? "Vence hoy" : `Vence el ${formatearFechaCorta(c.fecha_vencimiento)}`}
                  monto={c.saldo}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function Cifra({
  icono: Icono,
  etiqueta,
  valor,
  de,
  detalle,
  alerta,
  href,
}: {
  icono: React.ComponentType<{ className?: string }>;
  etiqueta: string;
  valor: number;
  de?: number;
  detalle?: string;
  alerta?: boolean;
  href: string;
}) {
  return (
    <a
      href={href}
      className={cn(
        "flex flex-col gap-1 rounded-xl border bg-card p-3 transition-colors hover:bg-muted/50 md:p-4",
        alerta && "border-destructive/40 bg-destructive/5",
      )}
    >
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icono className={cn("size-4", alerta ? "text-destructive" : "text-primary")} />
        {etiqueta}
      </span>
      <span className={cn("text-2xl font-bold tabular-nums", alerta && "text-destructive")}>
        {valor}
        {de !== undefined && <span className="text-sm font-normal text-muted-foreground"> de {de}</span>}
      </span>
      {detalle && <span className={cn("text-xs tabular-nums", alerta && "text-destructive")}>{detalle}</span>}
    </a>
  );
}

function ListaSemana({
  id,
  titulo,
  descripcion,
  vacio,
  atletas,
}: {
  id: string;
  titulo: string;
  descripcion: string;
  vacio: string;
  atletas: { id: string; nombre: string }[];
}) {
  return (
    <Card id={id} className="scroll-mt-20">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle>
            {titulo} <span className="font-normal text-muted-foreground">({atletas.length})</span>
          </CardTitle>
          <p className="text-xs text-muted-foreground">{descripcion}</p>
        </div>
        <Link href="/semana?filtro=pendientes" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Marcar
        </Link>
      </CardHeader>
      <CardContent>
        {atletas.length === 0 ? (
          <p className="text-sm text-muted-foreground">{vacio}</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {atletas.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/atletas/${a.id}`}
                  className="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm font-medium transition-colors hover:bg-muted/50"
                >
                  {a.nombre}
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function FilaPago({
  atleta,
  detalle,
  monto,
  alerta = false,
}: {
  atleta: { id: string; nombre: string } | null;
  detalle: string;
  monto: number;
  alerta?: boolean;
}) {
  return (
    <li>
      <Link
        href={`/atletas/${atleta?.id}#pagos`}
        className="-mx-2 flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-muted/50"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{atleta?.nombre}</p>
          <p className={cn("text-xs", alerta ? "text-destructive" : "text-muted-foreground")}>{detalle}</p>
        </div>
        <span className="font-semibold tabular-nums">{formatearCOP(monto)}</span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}
