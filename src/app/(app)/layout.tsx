import { Suspense } from "react";
import { BotonSalir } from "@/components/boton-salir";
import { ControlInactividad } from "@/components/control-inactividad";
import { Logo } from "@/components/logo";
import { NavegacionInferior, NavegacionLateral } from "@/components/navegacion";
import { PrepararSemana } from "@/components/semana/preparar-semana";

/** Diseño de las secciones de la app: solo se llega aquí con sesión iniciada (proxy.ts). */
export default function LayoutApp({ children }: LayoutProps<"/">) {
  return (
    <>
      <ControlInactividad />
      <Suspense>
        <PrepararSemana />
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
          <Logo className="px-2" />
          {/* La navegación lee la ruta actual: en rutas dinámicas debe ir en Suspense (Cache Components). */}
          <Suspense>
            <NavegacionLateral />
          </Suspense>
          <div className="mt-auto">
            <BotonSalir className="text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" />
          </div>
        </aside>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 md:px-8 md:pb-8">{children}</main>
      </div>
      <Suspense>
        <NavegacionInferior />
      </Suspense>
    </>
  );
}
