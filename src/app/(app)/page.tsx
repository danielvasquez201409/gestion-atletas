import { Suspense } from "react";
import { connection } from "next/server";
import { Portada } from "@/components/portada";
import { SeccionPendiente } from "@/components/seccion-pendiente";
import { formatearFechaLarga, hoyEnColombia } from "@/lib/fechas";

/** La fecha de hoy se calcula en cada visita, no al compilar. */
async function FechaDeHoy() {
  await connection();
  return <>Hoy es {formatearFechaLarga(hoyEnColombia())}</>;
}

export default function Inicio() {
  return (
    <div className="flex flex-col gap-6">
      <Portada>
        <p className="min-h-5">
          <Suspense fallback={null}>
            <FechaDeHoy />
          </Suspense>
        </p>
      </Portada>
      <SeccionPendiente
        titulo="Inicio"
        paso={9}
        descripcion="Aquí verás los atletas por analizar y por planear esta semana, y los pagos que vencen pronto o están atrasados."
      />
    </div>
  );
}
