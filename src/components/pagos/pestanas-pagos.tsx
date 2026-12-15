import Link from "next/link";
import { cn } from "@/lib/utils";

const PESTANAS = [
  { href: "/pagos", etiqueta: "Cobros", clave: "cobros" },
  { href: "/pagos/negocio", etiqueta: "Negocio", clave: "negocio" },
] as const;

/** Pestañas de la sección Pagos: el día a día de cobros y el tablero del negocio. */
export function PestanasPagos({ activa }: { activa: (typeof PESTANAS)[number]["clave"] }) {
  return (
    <nav aria-label="Vistas de pagos" className="flex w-fit gap-1 rounded-lg bg-muted p-1">
      {PESTANAS.map((p) => (
        <Link
          key={p.clave}
          href={p.href}
          aria-current={p.clave === activa ? "page" : undefined}
          className={cn(
            "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
            p.clave === activa
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {p.etiqueta}
        </Link>
      ))}
    </nav>
  );
}
