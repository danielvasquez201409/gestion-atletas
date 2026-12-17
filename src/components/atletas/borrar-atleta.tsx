"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Campo, ErrorFormulario } from "@/components/formulario/campos";
import { nombreCoincide } from "@/lib/borrado";
import { formatearCOP } from "@/lib/moneda";
import type { ResumenBorrado } from "@/lib/datos/atletas";

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Zona para borrar el atleta para siempre: muestra lo que se pierde y pide escribir su nombre. */
export function BorrarAtleta({
  nombre,
  resumen,
  accion,
}: {
  nombre: string;
  resumen: ResumenBorrado;
  accion: (nombreEscrito: string) => Promise<void>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [escrito, setEscrito] = useState("");
  const [error, setError] = useState<string>();
  const [pendiente, iniciar] = useTransition();
  const router = useRouter();
  const coincide = nombreCoincide(escrito, nombre);

  const perdidas = [
    resumen.pagos > 0 &&
      `${plural(resumen.pagos, "pago", "pagos")} por ${formatearCOP(resumen.totalPagado)}, que también ${resumen.pagos === 1 ? "sale" : "salen"} de los totales del negocio`,
    resumen.carreras > 0 && plural(resumen.carreras, "carrera con sus resultados", "carreras con sus resultados"),
    resumen.semanas > 0 && plural(resumen.semanas, "semana del control semanal", "semanas del control semanal"),
    resumen.tests > 0 && plural(resumen.tests, "test", "tests"),
    resumen.cuadrantes > 0 && plural(resumen.cuadrantes, "análisis por cuadrantes", "análisis por cuadrantes"),
    resumen.medidas > 0 && plural(resumen.medidas, "registro de medidas y umbrales", "registros de medidas y umbrales"),
  ].filter((p): p is string => Boolean(p));

  if (!abierto) {
    return (
      <Button
        type="button"
        variant="ghost"
        className="w-fit gap-1.5 self-center text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => setAbierto(true)}
      >
        <Trash2 aria-hidden />
        Borrar atleta
      </Button>
    );
  }

  return (
    <Card className="border-destructive/50">
      <CardHeader>
        <CardTitle className="text-destructive">Borrar a {nombre}</CardTitle>
        <CardDescription>
          Se borra para siempre su ficha con todo su historial y no se puede deshacer desde la app. Si solo dejó de
          entrenar contigo, mejor usa Inactivar: conserva el historial.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="text-sm">
          <p className="font-medium">También se borra:</p>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">
            {perdidas.map((p) => (
              <li key={p}>{p}</li>
            ))}
            <li>sus datos personales, objetivos, lesiones, tarifas, ciclos de cobro y pausas</li>
          </ul>
        </div>
        <form
          className="flex flex-col gap-3"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (!coincide) return;
            setError(undefined);
            iniciar(async () => {
              try {
                await accion(escrito);
                router.push("/atletas");
              } catch {
                setError("No se pudo borrar. Revisa tu conexión e inténtalo de nuevo.");
              }
            });
          }}
        >
          <Campo etiqueta={`Para confirmar, escribe su nombre: ${nombre}`} htmlFor="confirmar-nombre">
            <Input
              id="confirmar-nombre"
              autoComplete="off"
              value={escrito}
              onChange={(ev) => setEscrito(ev.target.value)}
            />
          </Campo>
          <ErrorFormulario mensaje={error} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={pendiente}
              onClick={() => {
                setAbierto(false);
                setEscrito("");
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="destructive" disabled={!coincide || pendiente} className="gap-1.5">
              <Trash2 aria-hidden />
              {pendiente ? "Borrando…" : "Borrar para siempre"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
