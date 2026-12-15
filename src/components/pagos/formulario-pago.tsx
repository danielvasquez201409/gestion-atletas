"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Campo, ErrorFormulario } from "@/components/formulario/campos";
import { repartirPago } from "@/lib/cobros";
import { formatearCOP, leerMontoCOP } from "@/lib/moneda";
import { MEDIOS_DE_PAGO } from "@/lib/opciones";
import { ESTADO_INICIAL, type EstadoFormulario } from "@/lib/validacion/formulario";
import { cn } from "@/lib/utils";

type CicloAbierto = { id: string; fecha_vencimiento: string; valor: number; saldo: number; en_pausa: boolean };
type CicloFuturo = { fecha_vencimiento: string; valor: number };

type Props = {
  accion: (previo: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  abiertos: CicloAbierto[];
  /** Próximas fechas de cobro que se pueden añadir como ciclos futuros, con su valor. */
  futurosPosibles: CicloFuturo[];
  hoy: string;
  urlCancelar: string;
};

const fechaCorta = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const mostrarFecha = (f: string) => fechaCorta.format(new Date(`${f}T00:00:00Z`));

export function FormularioPago({ accion, abiertos, futurosPosibles, hoy, urlCancelar }: Props) {
  const [estado, enviar, enviando] = useActionState(accion, ESTADO_INICIAL);
  const v = (campo: string, porDefecto = "") => estado.valores?.[campo] ?? porDefecto;
  const e = (campo: string) => estado.errores?.[campo];

  const [monto, setMonto] = useState(v("monto"));
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [futuros, setFuturos] = useState(0);
  const anadidos = futurosPosibles.slice(0, futuros);

  // Vista previa del reparto, con la misma regla que usa el servidor.
  const reparto = useMemo(() => {
    const montoNumero = leerMontoCOP(monto) ?? 0;
    const objetivo = [
      ...abiertos.filter((c) => elegidos.includes(c.id)).map((c) => ({ id: c.id, fecha: c.fecha_vencimiento, saldo: c.saldo })),
      ...anadidos.map((c) => ({ id: `futuro-${c.fecha_vencimiento}`, fecha: c.fecha_vencimiento, saldo: c.valor })),
    ].sort((a, b) => a.fecha.localeCompare(b.fecha));
    const r = repartirPago(montoNumero, objetivo);
    const porCiclo = new Map(r.asignaciones.map((a) => [a.ciclo_id, a.monto]));
    const total = objetivo.reduce((t, c) => t + c.saldo, 0);
    return { montoNumero, porCiclo, sobrante: r.sobrante, total };
  }, [monto, elegidos, anadidos, abiertos]);

  const alternar = (id: string) =>
    setElegidos((actual) => (actual.includes(id) ? actual.filter((x) => x !== id) : [...actual, id]));

  return (
    <form action={enviar} key={JSON.stringify(estado.valores ?? {})} className="flex flex-col gap-5" noValidate>
      <ErrorFormulario mensaje={estado.error} />
      {estado.errores && !estado.error && <ErrorFormulario mensaje="Revisa los campos marcados en rojo." />}

      <Card>
        <CardHeader>
          <CardTitle>Pago</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Fecha del pago *" htmlFor="fecha" error={e("fecha")}>
            <Input id="fecha" name="fecha" type="date" defaultValue={v("fecha", hoy)} aria-invalid={e("fecha") ? true : undefined} />
          </Campo>
          <Campo etiqueta="Monto *" htmlFor="monto" error={e("monto")} ayuda={reparto.montoNumero ? formatearCOP(reparto.montoNumero) : "En pesos, sin centavos"}>
            <Input
              id="monto"
              name="monto"
              inputMode="numeric"
              placeholder="Ej.: 350.000"
              value={monto}
              onChange={(ev) => setMonto(ev.target.value)}
              aria-invalid={e("monto") ? true : undefined}
            />
          </Campo>
          <Campo etiqueta="Medio de pago" htmlFor="medio" error={e("medio")} ayuda="Elige uno o escribe otro.">
            <Input id="medio" name="medio" list="medios" defaultValue={v("medio")} autoComplete="off" />
            <datalist id="medios">
              {MEDIOS_DE_PAGO.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </Campo>
          <Campo etiqueta="Nota" htmlFor="nota" error={e("nota")}>
            <Input id="nota" name="nota" defaultValue={v("nota")} />
          </Campo>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ciclos que cubre</CardTitle>
          <CardDescription>
            Marca los ciclos que paga. El dinero llena primero el más antiguo. Para pagos adelantados, añade ciclos
            futuros: se crean al guardar el pago.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {e("ciclos") && <p className="text-sm text-destructive">{e("ciclos")}</p>}

          {abiertos.length === 0 && anadidos.length === 0 && (
            <p className="text-sm text-muted-foreground">No hay ciclos pendientes. Añade un ciclo futuro si es un pago adelantado.</p>
          )}

          <ul className="flex flex-col gap-2">
            {abiertos.map((c) => {
              const marcado = elegidos.includes(c.id);
              const cubre = reparto.porCiclo.get(c.id) ?? 0;
              return (
                <li key={c.id}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors",
                      marcado ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                    )}
                  >
                    <input
                      type="checkbox"
                      name="ciclo"
                      value={c.id}
                      checked={marcado}
                      onChange={() => alternar(c.id)}
                      className="size-4 accent-primary"
                    />
                    <span className="flex-1">
                      <span className="font-medium">Vence {mostrarFecha(c.fecha_vencimiento)}</span>
                      {c.fecha_vencimiento < hoy && <span className="ml-2 text-xs text-destructive">atrasado</span>}
                      {c.en_pausa && <span className="ml-2 text-xs text-muted-foreground">en pausa</span>}
                      <span className="block text-xs text-muted-foreground">
                        Saldo {formatearCOP(c.saldo)}
                        {c.saldo !== c.valor && ` de ${formatearCOP(c.valor)}`}
                      </span>
                    </span>
                    {marcado && <Cubre cubre={cubre} saldo={c.saldo} />}
                  </label>
                </li>
              );
            })}
            {anadidos.map((c, i) => {
              const cubre = reparto.porCiclo.get(`futuro-${c.fecha_vencimiento}`) ?? 0;
              const ultimo = i === anadidos.length - 1;
              return (
                <li key={c.fecha_vencimiento} className="flex items-center gap-3 rounded-lg border border-primary bg-primary/5 p-3 text-sm">
                  <input type="hidden" name="futuro" value={c.fecha_vencimiento} />
                  <span className="flex-1">
                    <span className="font-medium">Vence {mostrarFecha(c.fecha_vencimiento)}</span>
                    <span className="ml-2 text-xs text-primary">ciclo futuro</span>
                    <span className="block text-xs text-muted-foreground">Valor {formatearCOP(c.valor)}</span>
                  </span>
                  <Cubre cubre={cubre} saldo={c.valor} />
                  {ultimo && (
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Quitar ciclo futuro" onClick={() => setFuturos(futuros - 1)}>
                      <X aria-hidden />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>

          {futuros < futurosPosibles.length ? (
            <Button type="button" variant="outline" className="w-fit gap-1.5" onClick={() => setFuturos(futuros + 1)}>
              <Plus aria-hidden />
              Añadir ciclo futuro
            </Button>
          ) : futurosPosibles.length === 0 ? (
            <p className="text-xs text-muted-foreground">Para añadir ciclos futuros, el atleta necesita una tarifa.</p>
          ) : null}

          {reparto.montoNumero > 0 && reparto.total > 0 && (
            <div className="rounded-lg bg-muted px-3 py-2 text-sm">
              Cubre {formatearCOP(reparto.montoNumero - reparto.sobrante)} de {formatearCOP(reparto.total)} marcados.
              {reparto.sobrante > 0 && (
                <span className="block text-destructive">
                  Sobran {formatearCOP(reparto.sobrante)}: no se guardan como saldo a favor.
                </span>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={urlCancelar} className={buttonVariants({ variant: "ghost", size: "lg" })}>
          Cancelar
        </Link>
        <Button type="submit" size="lg" disabled={enviando}>
          {enviando ? "Guardando…" : "Registrar pago"}
        </Button>
      </div>
    </form>
  );
}

function Cubre({ cubre, saldo }: { cubre: number; saldo: number }) {
  if (cubre === 0) return <span className="text-xs text-muted-foreground">Sin cubrir</span>;
  return (
    <span className={cn("text-right text-xs font-medium", cubre >= saldo ? "text-primary" : "text-amber-600")}>
      {formatearCOP(cubre)}
      <span className="block font-normal text-muted-foreground">{cubre >= saldo ? "completo" : "parcial"}</span>
    </span>
  );
}
