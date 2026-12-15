"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { crearClienteNavegador } from "@/lib/supabase/navegador";
import { COOKIE_ACTIVIDAD, RUTA_INGRESAR } from "@/lib/sesion";

/** Cierra la sesión en este navegador y vuelve a la pantalla de ingreso. */
export async function cerrarSesion(motivo?: string) {
  await crearClienteNavegador().auth.signOut({ scope: "local" });
  document.cookie = `${COOKIE_ACTIVIDAD}=; path=/; max-age=0`;
  // Navegación completa para que proxy.ts vea la sesión cerrada.
  window.location.replace(motivo ? `${RUTA_INGRESAR}?motivo=${motivo}` : RUTA_INGRESAR);
}

export function BotonSalir({ compacto = false, className }: { compacto?: boolean; className?: string }) {
  const [saliendo, setSaliendo] = useState(false);
  return (
    <Button
      variant="ghost"
      size={compacto ? "sm" : "default"}
      className={cn(!compacto && "w-full justify-start gap-3 text-muted-foreground", className)}
      disabled={saliendo}
      onClick={() => {
        setSaliendo(true);
        void cerrarSesion();
      }}
    >
      <LogOut aria-hidden />
      {saliendo ? "Saliendo…" : "Salir"}
    </Button>
  );
}
