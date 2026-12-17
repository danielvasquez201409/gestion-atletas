import { NOMBRE_PROTOCOLO } from "@/lib/cuadrantes";
import type { AnalisisCuadrantes } from "@/lib/datos/cuadrantes";
import { formatearFechaCorta } from "@/lib/fechas";

const TIPO: Record<AnalisisCuadrantes["tipo"], string> = { test: "Test de FTP", carrera: "Carrera", entrenamiento: "Entrenamiento" };

export const tipoDe = (a: Pick<AnalisisCuadrantes, "tipo">) => TIPO[a.tipo];

/** Protocolo de un análisis: el suyo (tests) o el del test de referencia (carreras y entrenamientos). */
export function textoProtocolo(a: Pick<AnalisisCuadrantes, "tipo" | "protocolo" | "referencia">): string {
  if (a.tipo === "test" && a.protocolo) return `Protocolo ${NOMBRE_PROTOCOLO[a.protocolo]}`;
  if (a.referencia?.protocolo) return `Ref.: test ${NOMBRE_PROTOCOLO[a.referencia.protocolo]} del ${formatearFechaCorta(a.referencia.fecha)}`;
  return "FTP escrito a mano";
}

/** Número con coma decimal. */
export const conComa = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace(".", ",");

/** Porcentaje con un decimal fijo: "12,0". */
export const porcentaje = (v: number) => v.toFixed(1).replace(".", ",");
