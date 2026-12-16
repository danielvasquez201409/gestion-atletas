import { cn } from "@/lib/utils";

/**
 * Símbolo de AnfibioX: un caimán asomando la cabeza sobre dos ondas de agua,
 * con tres escamas en el lomo (natación, bici y trote).
 * - "oscuro": para fondo negro o foto (caimán azul, ondas azul claro y blanca).
 * - "claro": para fondo blanco (caimán negro, ondas azul claro y azul).
 */
export function SimboloCaiman({
  variante = "oscuro",
  className,
}: {
  variante?: "oscuro" | "claro";
  className?: string;
}) {
  const oscuro = variante === "oscuro";
  return (
    <svg viewBox="0 36 200 66" className={className} role="img" aria-label="Caimán de AnfibioX">
      <g className={oscuro ? "fill-primary" : "fill-sidebar"}>
        <path d="M8 70 L14 59 L20 70 Z M26 70 L32 57 L38 70 Z M44 70 L50 55 L56 70 Z" />
        <path d="M60 70 C60 58 67 51 77 50 C81 40 95 38 100 47 C113 51 135 53 160 55 C168 51 177 52 181 57 C185 61 187 66 187 70 Z" />
      </g>
      <circle cx="89" cy="47" r="5" fill="#ffffff" />
      <ellipse cx="89.5" cy="47" rx="1.4" ry="3.8" className="fill-sidebar" />
      <circle cx="178" cy="58" r="1.8" fill="#ffffff" />
      <path
        d="M116 66 L123 61.5 L128 66 L135 61.5 L140 66 L147 61.5 L152 66 L159 61.5 L164 66 L171 62.5 L176 66"
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M4 80 q12 -8 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0"
        fill="none"
        className="stroke-natacion"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M4 95 q12 -8 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0"
        fill="none"
        className={oscuro ? "stroke-white" : "stroke-primary"}
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Nombre de la marca: "Anfibio" + "X" en azul. */
export function NombreMarca({ className, claseX }: { className?: string; claseX?: string }) {
  return (
    <span className={cn("font-bold tracking-tight whitespace-nowrap", className)}>
      Anfibio<span className={cn("text-natacion", claseX)}>X</span>
    </span>
  );
}

/**
 * Logo de AnfibioX con el nombre de la herramienta debajo.
 * Pensado para ir sobre fondo negro (barra lateral y cabecera del celular).
 */
export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <SimboloCaiman className="h-8 w-auto shrink-0" />
      <div className="flex flex-col leading-tight">
        <NombreMarca className="text-lg leading-none text-sidebar-foreground" />
        <span className="mt-0.5 text-[0.65rem] font-medium tracking-widest whitespace-nowrap text-sidebar-foreground/60 uppercase">
          Gestión de atletas
        </span>
      </div>
    </div>
  );
}
