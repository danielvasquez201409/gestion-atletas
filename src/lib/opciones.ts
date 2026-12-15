/**
 * Listas de opciones de la plataforma. Cambiar aquí para agregar o quitar opciones;
 * en la base de datos estos campos son texto libre, así que no hace falta migración.
 */

export const DISCIPLINAS = ["Triatlón", "Duatlón", "Running", "Ciclismo", "Natación", "Acuatlón"] as const;

export const NIVELES = ["Principiante", "Intermedio", "Avanzado", "Élite"] as const;

/** Valores tal como los guarda la base de datos (restricción en atleta.sexo). */
export const SEXOS = [
  { valor: "femenino", etiqueta: "Femenino" },
  { valor: "masculino", etiqueta: "Masculino" },
  { valor: "otro", etiqueta: "Otro" },
] as const;

export const ESTADOS_ATLETA = [
  { valor: "activo", etiqueta: "Activo" },
  { valor: "pausado", etiqueta: "Pausado" },
  { valor: "inactivo", etiqueta: "Inactivo" },
] as const;

export const ESTADOS_LESION = [
  { valor: "activa", etiqueta: "Activa" },
  { valor: "en_recuperacion", etiqueta: "En recuperación" },
  { valor: "resuelta", etiqueta: "Resuelta" },
] as const;

export type EstadoAtleta = (typeof ESTADOS_ATLETA)[number]["valor"];
export type EstadoLesion = (typeof ESTADOS_LESION)[number]["valor"];
export type Sexo = (typeof SEXOS)[number]["valor"];

export function etiquetaDe<T extends { valor: string; etiqueta: string }>(
  lista: readonly T[],
  valor: string | null | undefined,
): string {
  return lista.find((o) => o.valor === valor)?.etiqueta ?? "";
}

/** Tipo de carrera: las mismas disciplinas de la ficha. */
export const TIPOS_CARRERA = DISCIPLINAS;

/** Sugerencias para la distancia (se puede escribir cualquier otra). */
export const DISTANCIAS_SUGERIDAS = [
  "Súper sprint",
  "Sprint",
  "Olímpico",
  "70.3",
  "Ironman",
  "5K",
  "10K",
  "21K",
  "42K",
] as const;

export const ESTADOS_CARRERA = [
  { valor: "planeada", etiqueta: "Planeada" },
  { valor: "completada", etiqueta: "Completada" },
] as const;

/** Segmentos con tiempo propio (restricción en carrera_segmento.segmento). */
export const SEGMENTOS = [
  { valor: "natacion", etiqueta: "Natación" },
  { valor: "t1", etiqueta: "T1" },
  { valor: "bici", etiqueta: "Bici" },
  { valor: "t2", etiqueta: "T2" },
  { valor: "carrera", etiqueta: "Carrera a pie" },
] as const;

export type Segmento = (typeof SEGMENTOS)[number]["valor"];

/** Segmentos que se piden según el tipo de carrera. Los demás tipos no llevan segmentos. */
export const SEGMENTOS_POR_TIPO: Partial<Record<string, readonly Segmento[]>> = {
  Triatlón: ["natacion", "t1", "bici", "t2", "carrera"],
  Duatlón: ["t1", "bici", "t2", "carrera"],
  Acuatlón: ["natacion", "t1", "carrera"],
};
