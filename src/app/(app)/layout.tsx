import { Suspense } from "react";
import { BotonSalir } from "@/components/boton-salir";
import { ControlInactividad } from "@/components/control-inactividad";
import { Logo } from "@/components/logo";
import { NavegacionInferior, NavegacionLateral } from "@/components/navegacion";
import { PrepararApp } from "@/components/preparar-app";
import { HAY_SELLO_NETLIFY } from "@/lib/sello-netlify";
import { cn } from "@/lib/utils";

/** Diseño de las secciones de la app: solo se llega aquí con sesión iniciada (proxy.ts). */
export default function LayoutApp({ children }: LayoutProps<"/">) {
  return (
    <>
      <ControlInactividad />
      <Suspense>
        <PrepararApp />
      </Suspense>
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-sidebar px-4 py-3 md:hidden">
        <Logo />
        <BotonSalir
          compacto
          className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        />
      </header>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-8 bg-sidebar px-4 py-6 md:flex">
          <Logo />
          {/* La navegación lee la ruta actual: en rutas dinámicas debe ir en Suspense (Cache Components). */}
          <Suspense>
            <NavegacionLateral />
          </Suspense>
          <div className="mt-auto">
            <BotonSalir className="text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" />
          </div>
        </aside>
        <main
          className={cn(
            "mx-auto w-full max-w-5xl flex-1 px-4 pt-6 md:px-8",
            // Espacio para que la barra inferior del celular y el sello de Netlify (unos 63 px, abajo
            // a la derecha, también en computador) no tapen los botones del final de la página.
            HAY_SELLO_NETLIFY ? "pb-40 md:pb-24" : "pb-24 md:pb-8",
          )}
        >
          {children}
        </main>
      </div>
      <Suspense>
        <NavegacionInferior />
      </Suspense>
    </>
  );
}
