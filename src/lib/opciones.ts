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
