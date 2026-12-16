import type { ReactNode } from "react";
import Image from "next/image";
import fotoPortada from "../../public/portada.jpg";
import { NombreMarca, SimboloCaiman } from "@/components/logo";

/** Foto de portada de la página de inicio, con un degradado negro y azul para leer el texto. */
export function Portada({ children }: { children?: ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden rounded-2xl bg-sidebar">
      <Image
        src={fotoPortada}
        alt="Triatleta saliendo del mar en la transición de natación"
        placeholder="blur"
        preload
        sizes="(min-width: 768px) 960px, 100vw"
        className="absolute inset-0 -z-10 size-full object-cover object-[center_12%]"
      />
      <div
        className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/35 to-primary/20"
        aria-hidden
      />
      <div className="flex min-h-56 flex-col justify-end gap-1 p-5 text-white md:min-h-80 md:p-8">
        <div className="flex items-center gap-2">
          <SimboloCaiman className="h-6 w-auto" />
          <NombreMarca className="text-base" />
        </div>
        <p className="text-2xl font-bold tracking-tight md:text-4xl">Gestión de atletas</p>
        {children ? <div className="text-sm text-white/80">{children}</div> : null}
      </div>
    </section>
  );
}
