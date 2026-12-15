import { Bike, Footprints, Waves } from "lucide-react";
import { cn } from "@/lib/utils";

const DISCIPLINAS = [
  { icono: Waves, fondo: "bg-natacion", nombre: "Natación" },
  { icono: Bike, fondo: "bg-ciclismo", nombre: "Ciclismo" },
  { icono: Footprints, fondo: "bg-carrera", nombre: "Carrera" },
];

/**
 * Logo de triatlón: natación, ciclismo y carrera, con el nombre de la herramienta.
 * Pensado para ir sobre fondo negro (barra lateral y cabecera del celular).
 */
export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="flex -space-x-1.5" role="img" aria-label="Triatlón: natación, ciclismo y carrera">
        {DISCIPLINAS.map(({ icono: Icono, fondo, nombre }) => (
          <span
            key={nombre}
            className={cn(
              "flex size-7 items-center justify-center rounded-full text-white ring-2 ring-white",
              fondo,
            )}
          >
            <Icono className="size-4" strokeWidth={2.5} aria-hidden />
          </span>
        ))}
      </div>
      <div className="flex flex-col leading-tight">
        <span className="text-[0.65rem] font-semibold tracking-widest text-natacion uppercase">
          Triatlón
        </span>
        <span className="text-sm font-bold whitespace-nowrap text-sidebar-foreground">Gestión de atletas</span>
      </div>
    </div>
  );
}
