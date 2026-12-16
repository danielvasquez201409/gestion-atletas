import { z } from "zod";
import { METRICAS, MODALIDADES, RANGOS_INICIALES, type AnalisisGuardado, type Rangos } from "@/lib/bikefit";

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
