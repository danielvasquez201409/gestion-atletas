import { z } from "zod";
import { METRICAS, MODALIDADES, RANGOS_INICIALES, type AnalisisGuardado, type Rangos } from "@/lib/bikefit";
import { METRICAS_TROTE, RANGOS_TROTE_INICIALES, type AnalisisTrote, type RangosTrote } from "@/lib/trote";
import { METRICAS_NATACION, RANGOS_NATACION_INICIALES, type AnalisisNatacion, type RangosNatacion } from "@/lib/natacion";

const grados = z.number().finite().min(0).max(180);

const rango = z
  .object({ min: grados, max: grados })
  .refine((r) => r.min < r.max, "El mínimo debe ser menor que el máximo.")
  .nullable();

const rangosModalidad = z.object(Object.fromEntries(METRICAS.map((m) => [m, rango])) as Record<(typeof METRICAS)[number], typeof rango>);

export const esquemaRangos = z.object(
  Object.fromEntries(MODALIDADES.map((m) => [m, rangosModalidad])) as Record<(typeof MODALIDADES)[number], typeof rangosModalidad>,
);

/** Rangos guardados en la base, completados con los de partida si falta algo o no son válidos. */
export function leerRangos(guardado: unknown): Rangos {
  const r = esquemaRangos.safeParse(guardado);
  return r.success ? (r.data as Rangos) : RANGOS_INICIALES;
}

const numero = z.number().finite();
const metrica = z.object({
  promedio: numero,
  min: numero,
  max: numero,
  muestras: z.number().int().min(0),
  estado: z.enum(["bien", "limite", "fuera", "info"]),
});
const frontalLado = z.object({ promedio: numero, recorrido: numero, muestras: z.number().int().min(0) }).nullable();

export const esquemaAnalisis = z.discriminatedUnion("vista", [
  z.object({
    version: z.literal(1),
    vista: z.literal("lateral"),
    modalidad: z.enum(MODALIDADES),
    rangos: rangosModalidad,
    resumen: z.object({
      lado: z.enum(["izquierda", "derecha"]),
      pedaladas: z.number().int().min(0),
      cadencia: numero.nullable(),
      metricas: z.object(Object.fromEntries(METRICAS.map((m) => [m, metrica.optional()])) as Record<(typeof METRICAS)[number], z.ZodOptional<typeof metrica>>),
      ejemplo: z.object({ abajo: numero, arriba: numero }).nullable(),
    }),
  }),
  z.object({
    version: z.literal(1),
    vista: z.literal("frontal"),
    resumen: z.object({ izquierda: frontalLado, derecha: frontalLado, diferencia: numero.nullable() }),
  }),
]);

export function validarAnalisis(valor: unknown): AnalisisGuardado | null {
  const r = esquemaAnalisis.safeParse(valor);
  return r.success ? (r.data as AnalisisGuardado) : null;
}

/** Ruta de una foto dentro del espacio "analisis": <atleta>/<análisis>/<1-3>.jpg */
export function rutaFotoValida(ruta: string, atletaId: string): boolean {
  return new RegExp(`^${atletaId}/[0-9a-f-]{36}/[1-3]\\.jpg$`).test(ruta);
}

// ---------------------------------------------------------------------------
// Trote
// ---------------------------------------------------------------------------

const rangoAmplio = z
  .object({ min: z.number().finite().min(-90).max(400), max: z.number().finite().min(-90).max(400) })
  .refine((r) => r.min < r.max, "El mínimo debe ser menor que el máximo.")
  .nullable();

export const esquemaRangosTrote = z.object(
  // Una medida nueva que no esté en los rangos guardados queda como solo informativa.
  Object.fromEntries(METRICAS_TROTE.map((m) => [m, rangoAmplio.default(null)])) as Record<(typeof METRICAS_TROTE)[number], ReturnType<typeof rangoAmplio.default>>,
);

export function leerRangosTrote(guardado: unknown): RangosTrote {
  const r = esquemaRangosTrote.safeParse(guardado);
  return r.success ? (r.data as RangosTrote) : RANGOS_TROTE_INICIALES;
}

const ladoFrontalTrote = z
  .object({ apoyos: z.number().int().min(0), alineacion: numero, cruces: z.number().int().min(0), caida: numero.nullable() })
  .nullable();

export const esquemaAnalisisTrote = z.union([
  z.object({
    version: z.literal(1),
    deporte: z.literal("trote"),
    vista: z.literal("lateral"),
    rangos: esquemaRangosTrote,
    resumen: z.object({
      lado: z.enum(["izquierda", "derecha"]),
      contactos: z.number().int().min(0),
      metricas: z.object(Object.fromEntries(METRICAS_TROTE.map((m) => [m, metrica.optional()])) as Record<(typeof METRICAS_TROTE)[number], z.ZodOptional<typeof metrica>>),
      pisadas: z.object({ talon: z.number().int().min(0), medio: z.number().int().min(0), antepie: z.number().int().min(0) }),
      ejemplo: z.object({ contacto: numero, apoyo: numero, despegue: numero, flexion: z.object({ t: numero, grados: numero }).optional() }).nullable(),
    }),
  }),
  z.object({
    version: z.literal(1),
    deporte: z.literal("trote"),
    vista: z.literal("frontal"),
    resumen: z.object({
      izquierda: ladoFrontalTrote,
      derecha: ladoFrontalTrote,
      difCaida: numero.nullable(),
      difAlineacion: numero.nullable(),
      ejemplo: z.object({ izquierda: numero.optional(), derecha: numero.optional() }),
    }),
  }),
]);

export function validarAnalisisTrote(valor: unknown): AnalisisTrote | null {
  const r = esquemaAnalisisTrote.safeParse(valor);
  return r.success ? (r.data as AnalisisTrote) : null;
}

// ---------------------------------------------------------------------------
// Natación
// ---------------------------------------------------------------------------

export const esquemaRangosNatacion = z.object(
  Object.fromEntries(METRICAS_NATACION.map((m) => [m, rangoAmplio.default(null)])) as Record<(typeof METRICAS_NATACION)[number], ReturnType<typeof rangoAmplio.default>>,
);

export function leerRangosNatacion(guardado: unknown): RangosNatacion {
  const r = esquemaRangosNatacion.safeParse(guardado);
  return r.success ? (r.data as RangosNatacion) : RANGOS_NATACION_INICIALES;
}

const ladoNatacion = z.object({
  codo_salida: metrica.optional(),
  entrada: metrica.optional(),
  cruces: z.number().int().min(0),
  respiraciones: z.number().int().min(0),
});

export const esquemaAnalisisNatacion = z.object({
  version: z.literal(1),
  deporte: z.literal("natacion"),
  vista: z.enum(["lateral", "frontal"]),
  rangos: esquemaRangosNatacion,
  resumen: z.object({
    metricas: z.object(Object.fromEntries(METRICAS_NATACION.map((m) => [m, metrica.optional()])) as Record<(typeof METRICAS_NATACION)[number], z.ZodOptional<typeof metrica>>),
    izquierda: ladoNatacion,
    derecha: ladoNatacion,
  }),
});

export function validarAnalisisNatacion(valor: unknown): AnalisisNatacion | null {
  const r = esquemaAnalisisNatacion.safeParse(valor);
  return r.success ? (r.data as AnalisisNatacion) : null;
}
