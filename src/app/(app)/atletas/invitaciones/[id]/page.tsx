import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { BotonAccion } from "@/components/atletas/controles-ficha";
import { FormularioAtleta } from "@/components/atletas/formulario-atleta";
import { obtenerInvitacion } from "@/lib/datos/invitaciones";
import { formatearFechaLarga, hoyEnColombia } from "@/lib/fechas";
import { leerRespuestas, respuestasAValores } from "@/lib/validacion/registro";
import { aceptarInvitacion, anularInvitacion } from "../acciones";

export const metadata: Metadata = { title: "Revisar registro" };

export default function RevisarRegistro({ params }: PageProps<"/atletas/invitaciones/[id]">) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <Link
        href="/atletas/invitaciones"
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Invitaciones
      </Link>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando registro…</p>}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/atletas/invitaciones/[id]">["params"] }) {
  const { id } = await params;
  await io();
  const invitacion = await obtenerInvitacion(id);
  if (!invitacion) notFound();

  if (invitacion.estado !== "respondida" || !invitacion.respondida_en) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-muted-foreground">
          Este registro ya no está por revisar.{" "}
          {invitacion.atleta_id && (
            <Link href={`/atletas/${invitacion.atleta_id}`} className="font-medium text-primary underline">
              Ver la ficha
            </Link>
          )}
        </CardContent>
      </Card>
    );
  }

  const hoy = hoyEnColombia();
  const fechaRespuesta = hoyEnColombia(new Date(invitacion.respondida_en));
  const respuestas = leerRespuestas(invitacion.respuestas);
  const valores = respuestasAValores(respuestas, fechaRespuesta, hoy);

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Revisar registro</h1>
        <p className="text-sm text-muted-foreground">
          {respuestas.nombre ?? "El atleta"} lo llenó el {formatearFechaLarga(fechaRespuesta)}
          {respuestas.autorizacion ? ", con su autorización de datos." : "."} Corrige lo que haga falta, revisa la
          fecha de inicio contigo y crea su ficha. Las lesiones, la salud, la disponibilidad y el objetivo quedan en
          notas.
        </p>
      </div>
      <FormularioAtleta
        accion={aceptarInvitacion.bind(null, invitacion.id)}
        hoy={hoy}
        urlCancelar="/atletas/invitaciones"
        valoresIniciales={valores}
        textoCrear="Crear ficha"
      />
      <BotonAccion
        variant="ghost"
        className="w-fit self-center text-muted-foreground"
        accion={anularInvitacion.bind(null, invitacion.id)}
        confirmar="¿Descartar este registro sin crear la ficha?"
        irA="/atletas/invitaciones"
      >
        Descartar registro
      </BotonAccion>
    </>
  );
}
