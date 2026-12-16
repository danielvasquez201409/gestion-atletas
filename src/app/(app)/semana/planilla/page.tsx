import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GenerarScript } from "@/components/semana/conectar-planilla";
import { clienteConSesion } from "@/lib/datos/sesion";
import { generarScriptPlanilla } from "./acciones";

export const metadata: Metadata = { title: "Conectar planilla" };

const formato = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Bogota",
});

export default function ConectarPlanilla() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Link href="/semana" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          Semana
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Conectar la planilla de seguimiento</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cómo funciona</CardTitle>
          <CardDescription>
            Cuando escribes en una casilla de <strong>retro</strong> de tu Planilla de seguimiento (Google Sheets), la
            semana del atleta queda <strong>analizada</strong> en la app; en una casilla de <strong>plan</strong>, queda{" "}
            <strong>planeada</strong>. Si borras la casilla, se desmarca.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm">
          <p>
            <strong>La semana</strong> sale del día que escribes: «16» en diciembre marca la semana del 14 al 20 de
            diciembre. Si escribes un texto (como «VIDEO»), se usa la fecha de hoy.
          </p>
          <p>
            <strong>El atleta</strong> sale del nombre de la columna B: «caro M» encuentra a «Carolina Montoya». Si no
            hay uno claro, la casilla queda con una nota que explica el motivo.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Instalar el script</CardTitle>
          <CardDescription>Se hace una sola vez, desde el computador.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
            <Estado />
          </Suspense>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm">
            <li>Genera el script con el botón de abajo y cópialo.</li>
            <li>
              En la planilla: <strong>Extensiones → Apps Script</strong>. Borra lo que haya en el editor, pega el script y
              guarda (ícono del disquete).
            </li>
            <li>
              Vuelve a la planilla y recárgala. Aparece el menú <strong>AnfibioX</strong>: elige{" "}
              <strong>Activar la conexión con la app</strong> y acepta los permisos que pide Google.
            </li>
            <li>
              Para enviar lo que ya tienes escrito, selecciona una casilla de la columna de esta semana y usa{" "}
              <strong>AnfibioX → Enviar la columna seleccionada</strong>.
            </li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}

async function Estado() {
  const supabase = await clienteConSesion();
  const { data } = await supabase.rpc("estado_planilla");
  const fila = data?.[0];
  return (
    <>
      {fila ? (
        <p className="text-sm">
          Clave creada el {formato.format(new Date(fila.creada_en))}.{" "}
          {fila.ultimo_uso
            ? `Último cambio recibido: ${formato.format(new Date(fila.ultimo_uso))}.`
            : "Todavía no ha llegado ningún cambio desde la planilla."}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">La planilla todavía no está conectada.</p>
      )}
      <GenerarScript accion={generarScriptPlanilla} yaConectada={Boolean(fila)} />
    </>
  );
}
