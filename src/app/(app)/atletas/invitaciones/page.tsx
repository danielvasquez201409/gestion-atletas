import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { ArrowLeft, ChevronRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BotonAccion } from "@/components/atletas/controles-ficha";
import { NuevaInvitacion, RenovarEnlace } from "@/components/invitaciones/controles-invitaciones";
import { listarInvitaciones } from "@/lib/datos/invitaciones";
import { formatearFechaCorta, hoyEnColombia } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import { anularInvitacion, crearInvitacion, renovarInvitacion } from "./acciones";

export const metadata: Metadata = { title: "Invitar atletas" };

export default function Invitaciones() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Link href="/atletas" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          Atletas
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Invitar atletas</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Enlace de registro</CardTitle>
          <CardDescription>
            El atleta abre el enlace en su celular, sin cuenta ni contraseña, y llena sus datos con su autorización.
            Tú lo revisas antes de crear su ficha. Cada enlace sirve una sola vez y dura 7 días.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <NuevaInvitacion accion={crearInvitacion} />
        </CardContent>
      </Card>

      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando invitaciones…</p>}>
        <Listas />
      </Suspense>
    </div>
  );
}

const fechaDe = (marca: string | null) => (marca ? formatearFechaCorta(hoyEnColombia(new Date(marca))) : "");

async function Listas() {
  await io();
  const invitaciones = await listarInvitaciones();
  const porRevisar = invitaciones.filter((i) => i.estado === "respondida");
  const pendientes = invitaciones.filter((i) => i.estado === "pendiente");
  const aceptadas = invitaciones.filter((i) => i.estado === "aceptada").slice(0, 10);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            Por revisar <span className="font-normal text-muted-foreground">({porRevisar.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {porRevisar.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay registros nuevos.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {porRevisar.map((i) => (
                <li key={i.id}>
                  <Link
                    href={`/atletas/invitaciones/${i.id}`}
                    className="-mx-2 flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-muted/50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{i.nombre_respuesta ?? i.nombre ?? "Sin nombre"}</p>
                      <p className="text-xs text-muted-foreground">Llenó el registro el {fechaDe(i.respondida_en)}</p>
                    </div>
                    <span className={cn(buttonVariants({ size: "sm" }))}>Revisar</span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {pendientes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              Esperando respuesta <span className="font-normal text-muted-foreground">({pendientes.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y">
              {pendientes.map((i) => {
                return (
                  <li key={i.id} className="flex flex-col gap-2 py-3">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{i.nombre ?? "Sin nombre"}</p>
                        <p className="text-xs text-muted-foreground">
                          Creado el {fechaDe(i.creada_en)} ·{" "}
                          {i.vencida ? <Badge variant="secondary">vencido</Badge> : `vence el ${fechaDe(i.vence_en)}`}
                        </p>
                      </div>
                      <BotonAccion
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Anular invitación"
                        accion={anularInvitacion.bind(null, i.id)}
                        confirmar="¿Anular esta invitación? Su enlace deja de servir."
                      >
                        <X aria-hidden />
                      </BotonAccion>
                    </div>
                    <RenovarEnlace accion={renovarInvitacion.bind(null, i.id)} nombre={i.nombre ?? undefined} />
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      {aceptadas.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Registros aceptados</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y">
              {aceptadas.map((i) => (
                <li key={i.id}>
                  {i.atleta_id ? (
                    <Link
                      href={`/atletas/${i.atleta_id}`}
                      className="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm hover:bg-muted/50"
                    >
                      {i.nombre_respuesta ?? i.nombre ?? "Sin nombre"}
                      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                    </Link>
                  ) : (
                    <p className="py-2 text-sm text-muted-foreground">{i.nombre_respuesta ?? i.nombre} (ficha borrada)</p>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  );
}
