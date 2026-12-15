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

/** Segmentos con tiempo propio (restricción en carrera_segmento.segmento), con su nombre general. */
export const SEGMENTOS = [
  { valor: "carrera_inicial", etiqueta: "Carrera inicial" },
  { valor: "natacion", etiqueta: "Natación" },
  { valor: "t1", etiqueta: "T1" },
  { valor: "bici", etiqueta: "Bici" },
  { valor: "t2", etiqueta: "T2" },
  { valor: "carrera", etiqueta: "Carrera a pie" },
] as const;

export type Segmento = (typeof SEGMENTOS)[number]["valor"];

type CasillaSegmento = { valor: Segmento; etiqueta: string };

/**
 * Casillas de tiempo según el tipo de carrera, en el orden en que se corren y con
 * el nombre que se muestra para ese tipo. Los demás tipos no llevan segmentos.
 */
export const SEGMENTOS_POR_TIPO: Partial<Record<string, readonly CasillaSegmento[]>> = {
  Triatlón: [
    { valor: "natacion", etiqueta: "Natación" },
    { valor: "t1", etiqueta: "T1" },
    { valor: "bici", etiqueta: "Bici" },
    { valor: "t2", etiqueta: "T2" },
    { valor: "carrera", etiqueta: "Carrera a pie" },
  ],
  Duatlón: [
    { valor: "carrera_inicial", etiqueta: "Running 1" },
    { valor: "bici", etiqueta: "Ciclismo" },
    { valor: "carrera", etiqueta: "Running 2" },
  ],
  Acuatlón: [
    { valor: "carrera_inicial", etiqueta: "Atletismo 1" },
    { valor: "natacion", etiqueta: "Natación" },
    { valor: "carrera", etiqueta: "Atletismo 2" },
  ],
};

/** Casillas que pide el formulario para un tipo de carrera. */
export function segmentosDeTipo(tipo: string | null | undefined): readonly CasillaSegmento[] {
  return (tipo && SEGMENTOS_POR_TIPO[tipo]) || [];
}

/**
 * Segmentos guardados, en el orden y con los nombres del tipo de carrera.
 * Los que no corresponden al tipo (si se cambió después) van al final con su nombre general.
 */
export function ordenarSegmentos<T extends { segmento: string }>(
  tipo: string | null | undefined,
  guardados: readonly T[],
): (T & { etiqueta: string })[] {
  const delTipo = segmentosDeTipo(tipo);
  const posicion = (s: string) => {
    const enTipo = delTipo.findIndex((c) => c.valor === s);
    return enTipo >= 0 ? enTipo : delTipo.length + SEGMENTOS.findIndex((c) => c.valor === s);
  };
  return [...guardados]
    .sort((a, b) => posicion(a.segmento) - posicion(b.segmento))
    .map((g) => ({
      ...g,
      etiqueta:
        delTipo.find((c) => c.valor === g.segmento)?.etiqueta ??
        SEGMENTOS.find((c) => c.valor === g.segmento)?.etiqueta ??
        g.segmento,
    }));
}

/** Medios de pago (se puede escribir otro). */
export const MEDIOS_DE_PAGO = ["Transferencia", "Efectivo", "Nequi", "Daviplata"] as const;
