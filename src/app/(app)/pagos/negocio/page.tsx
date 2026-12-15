import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GraficoIngresos, type FilaGrafico } from "@/components/pagos/grafico-ingresos";
import { PestanasPagos } from "@/components/pagos/pestanas-pagos";
import { datosDeNegocio } from "@/lib/datos/negocio";
import { hoyEnColombia } from "@/lib/fechas";
import { formatearCOP } from "@/lib/moneda";
import { escalaDelGrafico, ingresosPorMes, movimientoPorMes, resumenAtletas } from "@/lib/negocio";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Negocio" };

const mesCorto = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", month: "short" });
const mesLargo = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", month: "long", year: "numeric" });
const fechaDeMes = (mes: string) => new Date(`${mes}-01T00:00:00Z`);
const decimal = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });

export default function Negocio() {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold tracking-tight">Pagos</h1>
      <PestanasPagos activa="negocio" />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando el tablero…</p>}>
        <Contenido />
      </Suspense>
    </div>
  );
}

async function Contenido() {
  // "Hoy" se calcula en cada visita, no al compilar.
  await io();
  const hoy = hoyEnColombia();
  const datos = await datosDeNegocio(hoy);

  const ingresos = ingresosPorMes(datos.meses, datos.pagos, datos.ciclos);
  const movimiento = movimientoPorMes(datos.meses, datos.atletas);
  const resumen = resumenAtletas(datos.atletas, hoy);
  const mesActual = hoy.slice(0, 7);

  const filas: FilaGrafico[] = ingresos.map((f) => ({
    ...f,
    corto: mesCorto.format(fechaDeMes(f.mes)).replace(".", ""),
    largo: mesLargo.format(fechaDeMes(f.mes)),
    enCurso: f.mes === mesActual,
  }));
  const escala = escalaDelGrafico(Math.max(...ingresos.map((f) => Math.max(f.recibido, f.esperado)), 0));

  const totalRecibido = ingresos.reduce((t, f) => t + f.recibido, 0);
  const totalEsperado = ingresos.reduce((t, f) => t + f.esperado, 0);
  const totalAltas = movimiento.reduce((t, m) => t + m.altas, 0);
  const totalBajas = movimiento.reduce((t, m) => t + m.bajas, 0);
  const meses = (n: number | null) => (n === null ? "—" : `${decimal.format(n)} ${n === 1 ? "mes" : "meses"}`);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Ingresos por mes</CardTitle>
          <CardDescription>Últimos 12 meses: lo recibido frente a lo que se debía cobrar.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-3">
            <Cifra etiqueta="Recibido en 12 meses" valor={formatearCOP(totalRecibido)} />
            <Cifra etiqueta="Esperado en 12 meses" valor={formatearCOP(totalEsperado)} />
          </div>
          <GraficoIngresos filas={filas} escala={escala} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Atletas</CardTitle>
          <CardDescription>Cuántos hay, cuántos entran y salen, y cuánto tiempo se quedan.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Cifra etiqueta="Activos" valor={String(resumen.activos)} />
            <Cifra etiqueta="Pausados" valor={String(resumen.pausados)} />
            <Cifra etiqueta="Permanencia actuales" valor={meses(resumen.permanenciaActuales)} pequena />
            <Cifra etiqueta="Permanencia de los que salieron" valor={meses(resumen.permanenciaSalieron)} pequena />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-medium">Altas y bajas por mes</p>
              <p className="text-xs text-muted-foreground">
                12 meses: {totalAltas} {totalAltas === 1 ? "alta" : "altas"} · {totalBajas}{" "}
                {totalBajas === 1 ? "baja" : "bajas"}
              </p>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1 font-medium">Mes</th>
                  <th className="py-1 text-right font-medium">Altas</th>
                  <th className="py-1 text-right font-medium">Bajas</th>
                  <th className="py-1 text-right font-medium">Neto</th>
                </tr>
              </thead>
              <tbody>
                {[...movimiento].reverse().map((m) => {
                  const neto = m.altas - m.bajas;
                  const vacio = m.altas === 0 && m.bajas === 0;
                  return (
                    <tr key={m.mes} className={cn("border-t", vacio && "text-muted-foreground")}>
                      <td className="py-1.5 first-letter:uppercase">{mesLargo.format(fechaDeMes(m.mes))}</td>
                      <td className="py-1.5 text-right tabular-nums">{m.altas}</td>
                      <td className="py-1.5 text-right tabular-nums">{m.bajas}</td>
                      <td className="py-1.5 text-right font-medium tabular-nums">
                        {neto > 0 ? `+${neto}` : neto}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="text-xs text-muted-foreground">
              Alta: la fecha de inicio del atleta. Baja: cuando se inactivó (se toma la última vez que se modificó su
              ficha). Los atletas pausados no cuentan como bajas.
            </p>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

function Cifra({ etiqueta, valor, pequena }: { etiqueta: string; valor: string; pequena?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{etiqueta}</p>
      <p className={cn("font-semibold tabular-nums", pequena ? "text-base" : "text-lg")}>{valor}</p>
    </div>
  );
}
