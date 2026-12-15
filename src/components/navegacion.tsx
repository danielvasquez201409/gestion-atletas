"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck, Flag, House, Users, Wallet, type LucideIcon } from "lucide-react";
import { HAY_SELLO_NETLIFY } from "@/lib/sello-netlify";
import { cn } from "@/lib/utils";

type Seccion = { href: string; etiqueta: string; icono: LucideIcon };

export const SECCIONES: Seccion[] = [
  { href: "/", etiqueta: "Inicio", icono: House },
  { href: "/atletas", etiqueta: "Atletas", icono: Users },
  { href: "/semana", etiqueta: "Semana", icono: CalendarCheck },
  { href: "/pagos", etiqueta: "Pagos", icono: Wallet },
  { href: "/carreras", etiqueta: "Carreras", icono: Flag },
];

function estaActiva(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Barra lateral en pantallas grandes. */
export function NavegacionLateral() {
  const pathname = usePathname();
  return (
    <nav aria-label="Secciones" className="flex flex-col gap-1">
      {SECCIONES.map(({ href, etiqueta, icono: Icono }) => {
        const activa = estaActiva(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={activa ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              activa
                ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-md shadow-sidebar-primary/30"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
          >
            <Icono className="size-4" aria-hidden />
            {etiqueta}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barra inferior fija en el celular. */
export function NavegacionInferior() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Secciones"
      className={cn(
        "fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur md:hidden",
        HAY_SELLO_NETLIFY
          ? "pb-[calc(env(safe-area-inset-bottom)+4rem)]"
          : "pb-[env(safe-area-inset-bottom)]",
      )}
    >
      <ul className="grid grid-cols-5">
        {SECCIONES.map(({ href, etiqueta, icono: Icono }) => {
          const activa = estaActiva(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={activa ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium",
                  activa ? "text-primary font-semibold" : "text-muted-foreground",
                )}
              >
                <Icono className="size-5" aria-hidden />
                {etiqueta}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
