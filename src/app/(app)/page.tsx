import { Suspense } from "react";
import Image from "next/image";
import { connection } from "next/server";
import { SeccionPendiente } from "@/components/seccion-pendiente";
import { formatearFechaLarga, hoyEnColombia } from "@/lib/fechas";
import fotoPortada from "@/imagenes/triatleta-salida-natacion.jpg";

/** La fecha de hoy se calcula en cada visita, no al compilar. */
async function FechaDeHoy() {
  await connection();
  return <>Hoy es {formatearFechaLarga(hoyEnColombia())}</>;
}

export default function Inicio() {
  return (
    <div className="flex flex-col gap-6">
      <section className="relative h-40 overflow-hidden rounded-xl md:h-52">
        <Image
          src={fotoPortada}
          alt="Triatleta saliendo del mar después del segmento de natación"
          fill
          preload
          placeholder="blur"
          sizes="(min-width: 1152px) 896px, (min-width: 768px) calc(100vw - 18rem), 100vw"
          className="object-cover object-[60%_30%]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-transparent" />
        <div className="absolute inset-y-0 left-0 flex flex-col justify-end p-5 text-white md:p-7">
          <p className="min-h-5 text-sm text-white/85">
            <Suspense fallback={null}>
              <FechaDeHoy />
            </Suspense>
          </p>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Inicio</h1>
        </div>
      </section>

      <SeccionPendiente
        paso={9}
        descripcion="Aquí verás los atletas por analizar y por planear esta semana, y los pagos que vencen pronto o están atrasados."
      />
    </div>
  );
}
