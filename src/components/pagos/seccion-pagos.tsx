import Link from "next/link";
import { Trash2, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BotonAccion } from "@/components/atletas/controles-ficha";
import { FormularioCiclo, FormularioTarifa } from "@/components/pagos/controles-pagos";
import { InsigniaCiclo } from "@/components/pagos/insignia-ciclo";
import type { CobrosAtleta } from "@/lib/datos/cobros";
import { describirDiaDeCobro, tarifaVigente } from "@/lib/cobros";
import { formatearFechaCorta, formatearFechaLarga } from "@/lib/fechas";
import { formatearCOP } from "@/lib/moneda";
import { cn } from "@/lib/utils";
import {
  agregarTarifa,
  editarCiclo,
  eliminarPago,
  eliminarTarifa,
  quitarPausaDeCiclo,
} from "@/app/(app)/pagos/acciones";

const CICLOS_VISIBLES = 12;

/** Sección "Pagos" de la ficha: condiciones, ciclos, pagos, tarifas y pausas. */
export function SeccionPagos({
  atletaId,
  fechaBaseCobro,
  cobros,
  hoy,
}: {
  atletaId: string;
  fechaBaseCobro: string;
  cobros: CobrosAtleta;
  hoy: string;
}) {
  const tarifas = cobros.tarifas.map((t) => ({ ...t, valor_mensual: Number(t.valor_mensual) }));
  const actual = tarifaVigente(tarifas, hoy);
  const deuda = cobros.ciclos
    .filter((c) => !c.en_pausa && c.fecha_vencimiento < hoy)
    .reduce((total, c) => total + c.saldo, 0);

  return (
    <Card id="pagos" className="scroll-mt-20">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle>Pagos</CardTitle>
          <CardDescription>
            {actual !== null ? `${formatearCOP(actual)} al mes` : "Sin tarifa"} · cobro {describirDiaDeCobro(fechaBaseCobro)}
            {deuda > 0 && <span className="text-destructive"> · Atrasado: {formatearCOP(deuda)}</span>}
          </CardDescription>
        </div>
        <Link href={`/atletas/${atletaId}/pago`} className={cn(buttonVariants(), "gap-1.5")}>
          <Wallet aria-hidden />
          Registrar pago
        </Link>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {tarifas.length === 0 && (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm">
            Agrega la tarifa del atleta para empezar a generar sus ciclos de cobro. Los cobros arrancan desde la fecha en
            que rige la primera tarifa.
          </p>
        )}

        <Ciclos ciclos={cobros.ciclos} hoy={hoy} />
        <Pagos pagos={cobros.pagos} />

        <details className="rounded-lg border p-3" open={tarifas.length === 0}>
          <summary className="cursor-pointer text-sm font-medium">Tarifas ({tarifas.length})</summary>
          <div className="mt-3 flex flex-col gap-4">
            {tarifas.length > 0 && (
              <ul className="flex flex-col divide-y text-sm">
                {tarifas.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2">
                    <span>
                      <span className="font-medium">{formatearCOP(t.valor_mensual)}</span> desde el{" "}
                      {formatearFechaLarga(t.vigente_desde)}
                    </span>
                    <BotonAccion
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Borrar tarifa"
                      accion={eliminarTarifa.bind(null, t.id)}
                      confirmar="¿Borrar esta tarifa? Los ciclos ya creados conservan su valor."
                    >
                      <Trash2 aria-hidden />
                    </BotonAccion>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">
              Una tarifa nueva solo aplica a los ciclos desde su fecha. Los ciclos existentes conservan su valor.
            </p>
            <FormularioTarifa accion={agregarTarifa.bind(null, atletaId)} hoy={hoy} />
          </div>
        </details>

        {cobros.pausas.length > 0 && (
          <details className="rounded-lg border p-3">
            <summary className="cursor-pointer text-sm font-medium">Pausas ({cobros.pausas.length})</summary>
            <ul className="mt-3 flex flex-col divide-y text-sm">
              {cobros.pausas.map((p) => (
                <li key={p.id} className="py-2">
                  Del {formatearFechaLarga(p.fecha_pausa)}{" "}
                  {p.fecha_reanudacion ? `al ${formatearFechaLarga(p.fecha_reanudacion)}` : <Badge variant="secondary">en curso</Badge>}
                  {p.motivo && <span className="text-muted-foreground"> · {p.motivo}</span>}
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

function Ciclos({ ciclos, hoy }: { ciclos: CobrosAtleta["ciclos"]; hoy: string }) {
  if (ciclos.length === 0) return null;
  const visibles = ciclos.slice(0, CICLOS_VISIBLES);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">Ciclos de cobro</p>
      <ul className="flex flex-col divide-y rounded-lg border">
        {visibles.map((c) => {
          const atrasado = c.saldo > 0 && !c.en_pausa && c.fecha_vencimiento < hoy;
          return (
            <li key={c.id} className="px-3 py-2.5">
              <details>
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="w-24 font-medium">{formatearFechaCorta(c.fecha_vencimiento)} {c.fecha_vencimiento.slice(0, 4)}</span>
                  <InsigniaCiclo estado={c.estado} />
                  {c.en_pausa && <Badge variant="secondary">En pausa</Badge>}
                  <span className="ml-auto text-right tabular-nums">
                    {formatearCOP(c.valor)}
                    {c.saldo > 0 && c.saldo !== c.valor && (
                      <span className="block text-xs text-muted-foreground">saldo {formatearCOP(c.saldo)}</span>
                    )}
                    {atrasado && <span className="block text-xs text-destructive">atrasado</span>}
                  </span>
                </summary>
                <div className="mt-2 flex flex-col gap-2 border-t pt-2">
                  <p className="text-xs text-muted-foreground">
                    Pagado {formatearCOP(c.pagado)}. Edita el valor o el estado si acordaste algo distinto con el atleta.
                  </p>
                  <FormularioCiclo
                    cicloId={c.id}
                    accion={editarCiclo.bind(null, c.id)}
                    valor={c.valor}
                    estadoCiclo={c.estado}
                  />
                  {c.en_pausa && (
                    <BotonAccion variant="outline" size="sm" className="w-fit" accion={quitarPausaDeCiclo.bind(null, c.id)}>
                      Ya resolví este cobro: quitar «en pausa»
                    </BotonAccion>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
      {ciclos.length > CICLOS_VISIBLES && (
        <p className="text-xs text-muted-foreground">Se muestran los {CICLOS_VISIBLES} ciclos más recientes de {ciclos.length}.</p>
      )}
    </div>
  );
}

function Pagos({ pagos }: { pagos: CobrosAtleta["pagos"] }) {
  if (pagos.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">Pagos recibidos</p>
      <ul className="flex flex-col divide-y rounded-lg border">
        {pagos.map((p) => {
          const cubre = p.pago_ciclo
            .map((pc) => pc.ciclo?.fecha_vencimiento)
            .filter((f): f is string => Boolean(f))
            .sort()
            .map((f) => formatearFechaCorta(f));
          return (
            <li key={p.id} className="flex items-start gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <p>
                  <span className="font-medium tabular-nums">{formatearCOP(Number(p.monto))}</span>{" "}
                  <span className="text-muted-foreground">
                    · {formatearFechaLarga(p.fecha)}
                    {p.medio && ` · ${p.medio}`}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {cubre.length ? `Cubre: ${cubre.join(", ")}` : "No cubre ciclos"}
                  {p.nota && ` · ${p.nota}`}
                </p>
              </div>
              <BotonAccion
                variant="ghost"
                size="icon-sm"
                aria-label="Borrar pago"
                accion={eliminarPago.bind(null, p.id)}
                confirmar={`¿Borrar el pago de ${formatearCOP(Number(p.monto))} del ${formatearFechaLarga(p.fecha)}? Los ciclos que cubría vuelven a quedar pendientes.`}
              >
                <Trash2 aria-hidden />
              </BotonAccion>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
