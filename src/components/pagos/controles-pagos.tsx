"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Campo, ErrorFormulario, Selector } from "@/components/formulario/campos";
import { ESTADOS_CICLO } from "@/lib/cobros";
import { ESTADO_INICIAL, type EstadoFormulario } from "@/lib/validacion/formulario";

type AccionFormulario = (previo: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;

function useFormulario(accion: AccionFormulario) {
  const [estado, enviar, enviando] = useActionState(accion, ESTADO_INICIAL);
  const e = (campo: string) => estado.errores?.[campo];
  // Tras un error se conservan los valores; tras guardar, el formulario vuelve a sus valores iniciales.
  const v = (campo: string, porDefecto = "") => (estado.ok ? porDefecto : (estado.valores?.[campo] ?? porDefecto));
  return { estado, enviar, enviando, e, v, clave: JSON.stringify(estado) };
}

/** Nueva tarifa con su fecha de vigencia. */
export function FormularioTarifa({ accion, hoy }: { accion: AccionFormulario; hoy: string }) {
  const { estado, enviar, enviando, e, v, clave } = useFormulario(accion);
  return (
    <form action={enviar} key={clave} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start" noValidate>
      <Campo etiqueta="Valor mensual" htmlFor="tarifa-valor" error={e("valor_mensual")}>
        <Input
          id="tarifa-valor"
          name="valor_mensual"
          inputMode="numeric"
          placeholder="Ej.: 350.000"
          defaultValue={v("valor_mensual")}
          aria-invalid={e("valor_mensual") ? true : undefined}
        />
      </Campo>
      <Campo etiqueta="Rige desde" htmlFor="tarifa-desde" error={e("vigente_desde")}>
        <Input id="tarifa-desde" name="vigente_desde" type="date" defaultValue={v("vigente_desde", hoy)} />
      </Campo>
      <Button type="submit" disabled={enviando} className="h-9 sm:mt-[22px]">
        {enviando ? "Guardando…" : "Agregar tarifa"}
      </Button>
      <div className="sm:col-span-3">
        <ErrorFormulario mensaje={estado.error} />
      </div>
    </form>
  );
}

/** Edición manual del valor y el estado de un ciclo, para los acuerdos con el atleta. */
export function FormularioCiclo({
  cicloId,
  accion,
  valor,
  estadoCiclo,
}: {
  cicloId: string;
  accion: AccionFormulario;
  valor: number;
  estadoCiclo: string;
}) {
  const { estado, enviar, enviando, e, v, clave } = useFormulario(accion);
  return (
    <form action={enviar} key={clave} className="grid gap-3 pt-2 sm:grid-cols-[1fr_1fr_auto] sm:items-start" noValidate>
      <Campo etiqueta="Valor" htmlFor={`ciclo-valor-${cicloId}`} error={e("valor")}>
        <Input id={`ciclo-valor-${cicloId}`} name="valor" inputMode="numeric" defaultValue={v("valor", String(valor))} aria-invalid={e("valor") ? true : undefined} />
      </Campo>
      <Campo etiqueta="Estado" htmlFor={`ciclo-estado-${cicloId}`} error={e("estado")}>
        <Selector id={`ciclo-estado-${cicloId}`} name="estado" opciones={ESTADOS_CICLO} defaultValue={v("estado", estadoCiclo)} />
      </Campo>
      <Button type="submit" size="sm" disabled={enviando} className="h-9 sm:mt-[22px]">
        {enviando ? "Guardando…" : "Guardar"}
      </Button>
      <div className="sm:col-span-3">
        <ErrorFormulario mensaje={estado.error} />
        {estado.ok && <p className="text-xs text-muted-foreground">Ciclo actualizado.</p>}
      </div>
    </form>
  );
}

/**
 * Botón Pausar, Reanudar o Reactivar que abre su formulario debajo.
 * - Pausar: fecha y motivo.
 * - Reanudar (pausado) y Reactivar (inactivo): fecha en que vuelve y nueva fecha de cobro.
 */
export function ControlEstadoAtleta({
  modo,
  accion,
  hoy,
}: {
  modo: "pausar" | "reanudar" | "reactivar";
  accion: AccionFormulario;
  hoy: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const { estado, enviar, enviando, e, v } = useFormulario(accion);
  const titulo = { pausar: "Pausar", reanudar: "Reanudar", reactivar: "Reactivar" }[modo];
  const mostrar = abierto && !estado.ok;

  return (
    <div className="flex flex-col gap-2">
      <Button variant={modo === "pausar" ? "outline" : "default"} onClick={() => setAbierto(!mostrar)} aria-expanded={mostrar}>
        {titulo}
      </Button>
      {mostrar && (
        <form
          action={enviar}
          className="flex w-full flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm sm:absolute sm:right-0 sm:top-full sm:z-10 sm:mt-2 sm:w-80"
          noValidate
        >
          {modo === "pausar" ? (
            <>
              <p className="text-sm text-muted-foreground">
                Deja de generar cobros y sale del control semanal. Los ciclos de este mes en adelante quedan «en pausa»
                para que los resuelvas con el atleta.
              </p>
              <Campo etiqueta="Fecha de la pausa" htmlFor="fecha_pausa" error={e("fecha_pausa")}>
                <Input id="fecha_pausa" name="fecha_pausa" type="date" defaultValue={v("fecha_pausa", hoy)} />
              </Campo>
              <Campo etiqueta="Motivo" htmlFor="motivo" error={e("motivo")}>
                <Input id="motivo" name="motivo" placeholder="Ej.: Lesión, viaje" defaultValue={v("motivo")} />
              </Campo>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Vuelve al control semanal y a los cobros. Los cobros siguen la nueva fecha de cobro; no se cobran los
                meses en que estuvo {modo === "reanudar" ? "en pausa" : "inactivo"}.
              </p>
              <Campo etiqueta="Fecha en que vuelve" htmlFor="fecha_reanudacion" error={e("fecha_reanudacion")}>
                <Input id="fecha_reanudacion" name="fecha_reanudacion" type="date" defaultValue={v("fecha_reanudacion", hoy)} />
              </Campo>
              <Campo
                etiqueta="Nueva fecha de cobro"
                htmlFor="nueva_fecha_cobro"
                error={e("nueva_fecha_cobro")}
                ayuda="El cobro caerá ese día de cada mes (29, 30 o 31: el último día)."
              >
                <Input id="nueva_fecha_cobro" name="nueva_fecha_cobro" type="date" defaultValue={v("nueva_fecha_cobro", hoy)} />
              </Campo>
            </>
          )}
          <ErrorFormulario mensaje={estado.error} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setAbierto(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando}>
              {enviando ? "Guardando…" : titulo}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
