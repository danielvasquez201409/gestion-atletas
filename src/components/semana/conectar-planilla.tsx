"use client";

import { useState, useTransition } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorFormulario } from "@/components/formulario/campos";
import type { EstadoScript } from "@/app/(app)/semana/planilla/acciones";

/** Botón que genera el script de Google y lo muestra para copiarlo. */
export function GenerarScript({ accion, yaConectada }: { accion: () => Promise<EstadoScript>; yaConectada: boolean }) {
  const [estado, setEstado] = useState<EstadoScript>({});
  const [pendiente, iniciar] = useTransition();
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    if (!estado.script) return;
    try {
      await navigator.clipboard.writeText(estado.script);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso para el portapapeles: el script queda visible para copiarlo a mano.
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Button
        type="button"
        size="lg"
        disabled={pendiente}
        className="w-fit gap-1.5"
        onClick={() => {
          if (yaConectada && !window.confirm("¿Generar un script nuevo? El script que tienes en la planilla dejará de funcionar hasta que lo reemplaces.")) return;
          iniciar(async () => setEstado(await accion()));
        }}
      >
        <KeyRound aria-hidden />
        {pendiente ? "Generando…" : yaConectada ? "Generar un script nuevo" : "Generar el script"}
      </Button>
      <ErrorFormulario mensaje={estado.error} />
      {estado.script && (
        <div className="flex flex-col gap-2 rounded-lg border border-primary/40 bg-primary/5 p-3">
          <p className="text-sm font-medium">Script listo. Solo se muestra ahora: cópialo y pégalo en la planilla.</p>
          <Button type="button" onClick={copiar} className="w-fit gap-1.5">
            {copiado ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copiado ? "Copiado" : "Copiar el script"}
          </Button>
          <textarea
            readOnly
            value={estado.script}
            onFocus={(ev) => ev.currentTarget.select()}
            className="h-48 w-full rounded-md border bg-background p-2 font-mono text-xs"
            aria-label="Script de Google"
          />
        </div>
      )}
    </div>
  );
}
