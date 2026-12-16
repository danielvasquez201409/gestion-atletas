import Image from "next/image";
import fotoPortada from "@/imagenes/triatleta-salida-natacion.jpg";
import { NombreMarca, SimboloCaiman } from "@/components/logo";

/**
 * Diseño de las pantallas de acceso, sin menú.
 * Celular: la foto arriba como franja. Escritorio: la foto ocupa la mitad izquierda.
 */
export default function LayoutAcceso({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-screen grid-rows-[auto_1fr] md:grid-cols-2 md:grid-rows-1">
      <div className="relative h-64 overflow-hidden md:h-auto">
        <Image
          src={fotoPortada}
          alt="Triatleta saliendo del mar después del segmento de natación"
          fill
          preload
          placeholder="blur"
          sizes="(min-width: 768px) 50vw, 100vw"
          className="object-cover object-[58%_18%] md:object-[60%_35%]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-6 text-white md:p-10">
          <div className="flex items-center gap-2">
            <SimboloCaiman className="h-7 w-auto md:h-9" />
            <NombreMarca className="text-lg md:text-xl" />
          </div>
          <p className="mt-1 text-2xl font-semibold tracking-tight md:text-4xl">Gestión de atletas</p>
          <p className="mt-2 hidden max-w-sm text-sm text-white/85 md:block">
            Fichas, carreras, control semanal y pagos de tus atletas en un solo lugar.
          </p>
        </div>
      </div>

      <main className="flex items-start justify-center px-4 py-8 md:items-center md:py-10">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
