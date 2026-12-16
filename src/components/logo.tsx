import Image from "next/image";
import caiman from "@/imagenes/anfibiox-caiman.png";
import { cn } from "@/lib/utils";

/** Símbolo de AnfibioX: el caimán azul, con fondo transparente. Se ajusta por alto (h-…). */
export function SimboloCaiman({ className }: { className?: string }) {
  return (
    <Image
      src={caiman}
      alt="Caimán de AnfibioX"
      sizes="160px"
      className={cn("w-auto shrink-0", className)}
    />
  );
}

/** Nombre de la marca: "Anfibio" + "X" en azul, en cursiva deportiva. */
export function NombreMarca({ className }: { className?: string }) {
  return (
    <span className={cn("font-extrabold tracking-tight whitespace-nowrap italic", className)}>
      Anfibio<span className="text-primary">X</span>
    </span>
  );
}

/**
 * Logo de AnfibioX con el nombre de la herramienta debajo.
 * Pensado para ir sobre fondo negro (barra lateral y cabecera del celular).
 */
export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <SimboloCaiman className="h-8" />
      <div className="flex flex-col leading-tight">
        <NombreMarca className="text-lg leading-none text-sidebar-foreground" />
        <span className="mt-0.5 text-[0.65rem] font-medium tracking-wider whitespace-nowrap text-sidebar-foreground/60 uppercase">
          Gestión de atletas
        </span>
      </div>
    </div>
  );
}
