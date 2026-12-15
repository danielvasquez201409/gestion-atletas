import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InsigniaCiclo } from "@/components/pagos/insignia-ciclo";
import { PestanasPagos } from "@/components/pagos/pestanas-pagos";
import { datosDePagos } from "@/lib/datos/cobros";
import { resumenCobros } from "@/lib/cobros";
import { formatearFechaCorta, formatearFechaLarga, hoyEnColombia } from "@/lib/fechas";
import { formatearCOP } from "@/lib/moneda";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Pagos" };

const nombreMes = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", month: "long", year: "numeric" });

export default function Pagos() {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold tracking-tight">Pagos</h1>
      <PestanasPagos activa="cobros" />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando pagos…</p>}>
        <Contenido />
      </Suspense>
    </div>
  );
}

async function Contenido() {
  // "Hoy" se calcula en cada visita, no al compilar.
  await io();
  const hoy = hoyEnColombia();
  const datos = await datosDePagos(hoy);
  const { porVencer, atrasados, mes } = resumenCobros(
    datos.ciclos,
    datos.pagosDelMes,
    hoy,
  );
  const totalAtrasado = atrasados.reduce((t, c) => t + c.saldo, 0);
  const porcentaje = mes.esperado ? Math.min(Math.round((mes.recibido / mes.esperado) * 100), 100) : 0;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="first-letter:uppercase">{nombreMes.format(new Date(`${hoy}T00:00:00Z`))}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Cifra etiqueta="Esperado" valor={formatearCOP(mes.esperado)} />
            <Cifra etiqueta="Recibido" valor={formatearCOP(mes.recibido)} />
            <Cifra
              etiqueta="Atrasado"
              valor={formatearCOP(totalAtrasado)}
              className={cn("col-span-2 sm:col-span-1", totalAtrasado > 0 && "text-destructive")}
            />
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Recibido frente a esperado"
            aria-valuenow={porcentaje}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${porcentaje}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">
            Esperado: ciclos que vencen este mes. Recibido: pagos con fecha de este mes, cubran el ciclo que cubran.
          </p>
        </CardContent>
      </Card>

      <Lista
        titulo="Atrasados"
        vacio="No hay pagos atrasados."
        filas={atrasados.map((c) => ({
          id: c.id,
          atleta: c.atleta,
          fecha: c.fecha_vencimiento,
          estado: c.estado,
          detalle: `${c.diasAtraso} ${c.diasAtraso === 1 ? "día" : "días"} de atraso`,
          monto: c.saldo,
          alerta: true,
        }))}
      />
      <Lista
        titulo="Vencen en los próximos 7 días"
        vacio="Nada vence en los próximos 7 días."
        filas={porVencer.map((c) => ({
          id: c.id,
          atleta: c.atleta,
          fecha: c.fecha_vencimiento,
          estado: c.estado,
          detalle: c.fecha_vencimiento === hoy ? "Vence hoy" : `Vence el ${formatearFechaCorta(c.fecha_vencimiento)}`,
          monto: c.saldo,
          alerta: false,
        }))}
      />

      <Card>
        <CardHeader>
          <CardTitle>Pagos recientes</CardTitle>
        </CardHeader>
        <CardContent>
          {datos.pagosRecientes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todavía no hay pagos registrados. Se registran desde la ficha de cada atleta.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {datos.pagosRecientes.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/atletas/${p.atleta?.id}#pagos`}
                    className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm transition-colors hover:bg-muted/50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{p.atleta?.nombre}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatearFechaLarga(p.fecha)}
                        {p.medio && ` · ${p.medio}`}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums">{formatearCOP(Number(p.monto))}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function Cifra({ etiqueta, valor, className }: { etiqueta: string; valor: string; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-0.5 rounded-lg border p-3", className)}>
      <span className="text-xs text-muted-foreground">{etiqueta}</span>
      <span className="text-lg font-bold tabular-nums">{valor}</span>
    </div>
  );
}

type Fila = {
  id: string;
  atleta: { id: string; nombre: string } | null;
  fecha: string;
  estado: string;
  detalle: string;
  monto: number;
  alerta: boolean;
};

function Lista({ titulo, vacio, filas }: { titulo: string; vacio: string; filas: Fila[] }) {
  const total = filas.reduce((t, f) => t + f.monto, 0);
  return (
    <Card>
      <CardHeader className="flex flex-row items-baseline justify-between gap-3">
        <CardTitle>
          {titulo} <span className="font-normal text-muted-foreground">({filas.length})</span>
        </CardTitle>
        {filas.length > 0 && <span className="text-sm font-semibold tabular-nums">{formatearCOP(total)}</span>}
      </CardHeader>
      <CardContent>
        {filas.length === 0 ? (
          <p className="text-sm text-muted-foreground">{vacio}</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {filas.map((f) => (
              <li key={f.id}>
                <Link
                  href={`/atletas/${f.atleta?.id}/pago`}
                  className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm transition-colors hover:bg-muted/50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{f.atleta?.nombre}</p>
                    <p className={cn("text-xs", f.alerta ? "text-destructive" : "text-muted-foreground")}>{f.detalle}</p>
                  </div>
                  <InsigniaCiclo estado={f.estado} />
                  <span className="w-24 text-right font-semibold tabular-nums">{formatearCOP(f.monto)}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
