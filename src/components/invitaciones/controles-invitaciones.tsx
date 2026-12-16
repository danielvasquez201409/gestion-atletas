"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, Copy, Link2, MessageCircle, RefreshCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Campo, ErrorFormulario } from "@/components/formulario/campos";
import { cn } from "@/lib/utils";
import type { EstadoEnlace } from "@/app/(app)/atletas/invitaciones/acciones";

/** Muestra un enlace recién creado con botones para copiarlo y enviarlo por WhatsApp. */
function EnlaceCreado({ enlace, nombre }: { enlace: string; nombre?: string }) {
  const [copiado, setCopiado] = useState(false);
  const mensaje =
    `Hola${nombre ? ` ${nombre.split(" ")[0]}` : ""}, este es tu enlace para registrar tus datos de deportista ` +
    `(es personal y dura 7 días): ${enlace}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso para el portapapeles: el enlace queda visible para copiarlo a mano.
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-primary/40 bg-primary/5 p-3">
      <p className="text-sm font-medium">Enlace listo. Solo se muestra ahora: envíalo de una vez.</p>
      <Input readOnly value={enlace} onFocus={(ev) => ev.currentTarget.select()} className="font-mono text-xs" aria-label="Enlace de registro" />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={copiar} className="gap-1.5">
          {copiado ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copiado ? "Copiado" : "Copiar"}
        </Button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants(), "gap-1.5")}
        >
          <MessageCircle aria-hidden />
          Enviar por WhatsApp
        </a>
      </div>
    </div>
  );
}

/** Formulario "Invitar atleta": nombre opcional y botón para crear el enlace. */
export function NuevaInvitacion({
  accion,
}: {
  accion: (previo: EstadoEnlace, formData: FormData) => Promise<EstadoEnlace>;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  const [nombre, setNombre] = useState("");

  return (
    <div className="flex flex-col gap-3">
      <form action={enviar} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Campo etiqueta="Nombre del atleta (opcional)" htmlFor="nombre-invitacion" className="flex-1">
          <Input
            id="nombre-invitacion"
            name="nombre"
            maxLength={120}
            value={nombre}
            onChange={(ev) => setNombre(ev.target.value)}
            placeholder="Para reconocerlo en la lista"
          />
        </Campo>
        <Button type="submit" size="lg" disabled={enviando} className="gap-1.5">
          <Link2 aria-hidden />
          {enviando ? "Creando…" : "Crear enlace"}
        </Button>
      </form>
      <ErrorFormulario mensaje={estado.error} />
      {estado.enlace && <EnlaceCreado key={estado.enlace} enlace={estado.enlace} nombre={nombre} />}
    </div>
  );
}

/** Botón "Nuevo enlace" de una invitación pendiente: el anterior deja de servir. */
export function RenovarEnlace({ accion, nombre }: { accion: () => Promise<EstadoEnlace>; nombre?: string }) {
  const [estado, setEstado] = useState<EstadoEnlace>({});
  const [pendiente, iniciar] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pendiente}
        className="w-fit gap-1.5"
        onClick={() => {
          if (!window.confirm("¿Crear un enlace nuevo? El enlace anterior dejará de servir.")) return;
          iniciar(async () => setEstado(await accion()));
        }}
      >
        <RefreshCw aria-hidden />
        {pendiente ? "Creando…" : "Nuevo enlace"}
      </Button>
      <ErrorFormulario mensaje={estado.error} />
      {estado.enlace && <EnlaceCreado key={estado.enlace} enlace={estado.enlace} nombre={nombre} />}
    </div>
  );
}
