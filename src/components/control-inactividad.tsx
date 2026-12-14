"use client";

import { useEffect } from "react";
import { cerrarSesion } from "@/components/boton-salir";
import {
  leerActividadEnNavegador,
  registrarActividadEnNavegador,
  sesionVencidaPorInactividad,
} from "@/lib/sesion";

const EVENTOS = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
const CADA_CUANTO_REGISTRAR_MS = 30_000;
const CADA_CUANTO_REVISAR_MS = 30_000;

/**
 * Registra la actividad del usuario y cierra la sesión tras 30 minutos sin actividad.
 * La marca se guarda en una cookie que proxy.ts también revisa, así que el cierre
 * ocurre aunque la pestaña haya quedado cerrada.
 */
export function ControlInactividad() {
  useEffect(() => {
    let ultimaEscritura = 0;
    const alActuar = () => {
      const ahora = Date.now();
      if (ahora - ultimaEscritura < CADA_CUANTO_REGISTRAR_MS) return;
      ultimaEscritura = ahora;
      registrarActividadEnNavegador(ahora);
    };

    const revisar = () => {
      if (sesionVencidaPorInactividad(leerActividadEnNavegador(), Date.now())) {
        void cerrarSesion("inactividad");
      }
    };

    // Al cargar la página cuenta como actividad (proxy.ts ya validó el tiempo antes de mostrarla).
    alActuar();
    EVENTOS.forEach((e) => window.addEventListener(e, alActuar, { passive: true }));
    const intervalo = window.setInterval(revisar, CADA_CUANTO_REVISAR_MS);
    // Al volver a una pestaña que estuvo en segundo plano, revisar enseguida.
    const alVolver = () => document.visibilityState === "visible" && revisar();
    document.addEventListener("visibilitychange", alVolver);

    return () => {
      EVENTOS.forEach((e) => window.removeEventListener(e, alActuar));
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, []);

  return null;
}
