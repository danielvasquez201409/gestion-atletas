import { BotonSalir } from "@/components/boton-salir";
import { ControlInactividad } from "@/components/control-inactividad";
import { NavegacionInferior, NavegacionLateral } from "@/components/navegacion";

/** Diseño de las secciones de la app: solo se llega aquí con sesión y verificación en dos pasos (proxy.ts). */
export default function LayoutApp({ children }: LayoutProps<"/">) {
  return (
    <>
      <ControlInactividad />
      <div className="mx-auto flex min-h-screen max-w-6xl">
        <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col gap-6 border-r px-4 py-6 md:flex">
          <p className="px-3 text-sm font-semibold">Gestión de atletas</p>
          <NavegacionLateral />
          <div className="mt-auto">
            <BotonSalir />
          </div>
        </aside>
        <div className="flex flex-1 flex-col">
          <header className="flex items-center justify-between border-b px-4 py-2 md:hidden">
            <p className="text-sm font-semibold">Gestión de atletas</p>
            <BotonSalir compacto />
          </header>
          <main className="flex-1 px-4 pt-6 pb-24 md:px-8 md:pb-8">{children}</main>
        </div>
      </div>
      <NavegacionInferior />
    </>
  );
}
