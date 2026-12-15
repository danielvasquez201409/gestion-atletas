import { z } from "zod";
import { partesFecha } from "@/lib/fechas";
import { SEGMENTOS, type Segmento } from "@/lib/opciones";
import { desdeIntervalo, formatearTiempo, leerTiempo } from "@/lib/tiempos";
import { erroresDe, textoONulo } from "./formulario";
import type { ResultadoValidacion } from "./atleta";

const PATRON_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const fechaValida = (fecha: string) => {
  try {
    partesFecha(fecha);
    return true;
  } catch {
    return false;
  }
};

const texto = (maximo: number) =>
  z
    .string()
    .max(maximo, `Máximo ${maximo} caracteres.`)
    .optional()
    .transform((v) => textoONulo(v));

const MENSAJE_TIEMPO = "Escribe h:mm:ss (5:12:33) o, si es menos de una hora, mm:ss (45:10).";

const tiempoOpcional = z
  .string()
  .optional()
  .transform((v, ctx) => {
    const limpio = textoONulo(v);
    if (limpio === null) return null;
    const segundos = leerTiempo(limpio);
    if (segundos === null || segundos === 0) {
      ctx.addIssue({ code: "custom", message: MENSAJE_TIEMPO });
      return z.NEVER;
    }
    return segundos;
  });

const posicionOpcional = z
  .string()
  .optional()
  .transform((v, ctx) => {
    const limpio = textoONulo(v);
    if (limpio === null) return null;
    if (!/^\d{1,5}$/.test(limpio) || Number(limpio) < 1) {
      ctx.addIssue({ code: "custom", message: "Escribe un número entero mayor que 0." });
      return z.NEVER;
    }
    return Number(limpio);
  });

export const esquemaCarrera = z.object({
  atleta_id: z.string({ error: "Elige el atleta." }).regex(PATRON_UUID, "Elige el atleta."),
  nombre: z.string({ error: "Escribe el nombre de la carrera." }).trim().min(1, "Escribe el nombre de la carrera.").max(150, "Máximo 150 caracteres."),
  fecha: z
    .string({ error: "Indica la fecha." })
    .trim()
    .min(1, "Indica la fecha.")
    .refine(fechaValida, "Fecha inválida."),
  lugar: texto(150),
  tipo: texto(50),
  distancia: texto(50),
  objetivo_previo: texto(200),
  resultado: tiempoOpcional,
  posicion_categoria: posicionOpcional,
  posicion_general: posicionOpcional,
  clima: texto(150),
  terreno: texto(150),
  nutricion: texto(2000),
  notas: texto(5000),
});

export type DatosCarrera = {
  carrera: Omit<z.output<typeof esquemaCarrera>, "resultado"> & {
    /** Segundos; la acción lo convierte a INTERVAL. */
    resultado: number | null;
    estado: "planeada" | "completada";
  };
  /** Solo los segmentos con tiempo escrito, en segundos. */
  segmentos: { segmento: Segmento; segundos: number }[];
};

/**
 * Valida el formulario de carrera (campos de la carrera y "segmento_<x>").
 * La carrera queda "completada" cuando tiene resultado oficial.
 */
export function validarCarrera(valores: Record<string, string>): ResultadoValidacion<DatosCarrera> {
  const r = esquemaCarrera.safeParse(valores);
  const errores: Record<string, string> = r.success ? {} : erroresDe(r.error);

  const segmentos: DatosCarrera["segmentos"] = [];
  for (const { valor } of SEGMENTOS) {
    const campo = `segmento_${valor}`;
    const limpio = textoONulo(valores[campo]);
    if (limpio === null) continue;
    const segundos = leerTiempo(limpio);
    if (segundos === null || segundos === 0) errores[campo] = MENSAJE_TIEMPO;
    else segmentos.push({ segmento: valor, segundos });
  }

  if (!r.success || Object.keys(errores).length) return { ok: false, errores };
  return {
    ok: true,
    datos: {
      carrera: { ...r.data, estado: r.data.resultado === null ? "planeada" : "completada" },
      segmentos,
    },
  };
}

type CarreraGuardada = {
  atleta_id: string;
  nombre: string;
  fecha: string;
  resultado: string | null;
  posicion_categoria: number | null;
  posicion_general: number | null;
  segmentos: { segmento: string; tiempo: string }[];
} & Partial<Record<"lugar" | "tipo" | "distancia" | "objetivo_previo" | "clima" | "terreno" | "nutricion" | "notas", string | null>>;

/** Carrera guardada -> valores del formulario (tiempos como 5:12:33). */
export function valoresDeCarrera(c: CarreraGuardada): Record<string, string> {
  const tiempo = (intervalo: string | null) => {
    const s = desdeIntervalo(intervalo);
    return s === null ? "" : formatearTiempo(s);
  };
  const valores: Record<string, string> = {
    atleta_id: c.atleta_id,
    nombre: c.nombre,
    fecha: c.fecha,
    resultado: tiempo(c.resultado),
    posicion_categoria: c.posicion_categoria?.toString() ?? "",
    posicion_general: c.posicion_general?.toString() ?? "",
  };
  for (const campo of ["lugar", "tipo", "distancia", "objetivo_previo", "clima", "terreno", "nutricion", "notas"] as const) {
    valores[campo] = c[campo] ?? "";
  }
  for (const s of c.segmentos) valores[`segmento_${s.segmento}`] = tiempo(s.tiempo);
  return valores;
}
