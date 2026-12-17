/**
 * Análisis de video de natación (crol). Fuera del agua el detector automático falla mucho
 * (espuma, refracción), así que el entrenador marca los momentos y los puntos; la app puede
 * sugerir los puntos y hace las cuentas. Funciones puras, sin navegador.
 */
import { PUNTOS, angulo, resultado, type Lado, type Punto, type Rango, type ResultadoMetrica, type Vista } from "@/lib/bikefit";

// ---------------------------------------------------------------------------
// Marcas
// ---------------------------------------------------------------------------

export const TIPOS_MARCA = ["angulo", "salida", "cabeza", "cuerpo", "eje", "entrada", "brazada", "respiracion"] as const;
export type TipoMarca = (typeof TIPOS_MARCA)[number];

/** Qué se marca en cada tipo: nombre, ayuda y los puntos a ubicar en orden (vacío = solo el momento). */
export const INFO_MARCA: Record<TipoMarca, { nombre: string; ayuda: string; puntos: string[]; vistas: Vista[] }> = {
  angulo: {
    nombre: "Medir ángulo",
    ayuda: "Elige el cuadro y marca 3 puntos: el segundo es el vértice (por ejemplo hombro, codo y muñeca con el codo alto).",
    puntos: ["Primer punto", "Vértice", "Tercer punto"],
    vistas: ["lateral", "frontal"],
  },
  salida: {
    nombre: "Codo antes de salir",
    ayuda: "Pausa justo antes de que la mano salga del agua, al final del empuje.",
    puntos: ["Hombro", "Codo", "Muñeca"],
    vistas: ["lateral"],
  },
  cabeza: {
    nombre: "Cabeza",
    ayuda: "Oreja, hombro y cadera. 180° = cabeza alineada con el cuerpo; menos = cabeza levantada.",
    puntos: ["Oreja", "Hombro", "Cadera"],
    vistas: ["lateral"],
  },
  cuerpo: {
    nombre: "Inclinación del cuerpo",
    ayuda: "Hombro y cadera. Cuántos grados está la cadera más abajo que el hombro respecto al agua.",
    puntos: ["Hombro", "Cadera"],
    vistas: ["lateral"],
  },
  eje: {
    nombre: "Eje del cuerpo",
    ayuda: "Línea que atraviesa todo el cuerpo: un punto arriba (cabeza) y otro abajo (entre las piernas). Queda dibujada en todo el video; si marcas otra, reemplaza a la anterior.",
    puntos: ["Arriba", "Abajo"],
    vistas: ["frontal"],
  },
  entrada: {
    nombre: "Entrada de la mano",
    ayuda: "En el cuadro en que la mano entra al agua: hombro y mano. Se mide el ángulo de esa línea respecto al eje del cuerpo.",
    puntos: ["Hombro", "Mano"],
    vistas: ["frontal"],
  },
  brazada: {
    nombre: "Mano entra (contar)",
    ayuda: "Marca cada vez que una mano entra al agua, para la frecuencia y el patrón de respiración.",
    puntos: [],
    vistas: ["lateral", "frontal"],
  },
  respiracion: {
    nombre: "Respiración",
    ayuda: "Marca cada vez que respira, indicando el lado hacia el que gira la cabeza.",
    puntos: [],
    vistas: ["lateral", "frontal"],
  },
};

/** Índices de MediaPipe para sugerir los puntos de cada marca (oreja: 7 izquierda, 8 derecha). */
export function puntosSugeridos(tipo: TipoMarca, lado: Lado): number[] {
  const i = PUNTOS[lado];
  switch (tipo) {
    case "angulo":
    case "salida":
      return [i.hombro, i.codo, i.muneca];
    case "cabeza":
      return [lado === "izquierda" ? 7 : 8, i.hombro, i.cadera];
    case "cuerpo":
      return [i.hombro, i.cadera];
    case "entrada":
      return [i.hombro, i.muneca];
    default:
      return [];
  }
}

export type PuntoMarca = { x: number; y: number };
export type Marca = { tipo: TipoMarca; t: number; lado: Lado; puntos: PuntoMarca[] };

const deg = (r: number) => (r * 180) / Math.PI;
const comoPunto = (p: PuntoMarca): Punto => ({ ...p, visible: 1 });

export type EntradaEje = {
  /** Ángulo entre la línea hombro→mano y el eje: positivo = va hacia el eje, negativo = abre hacia afuera. */
  angulo: number;
  /** La mano quedó del otro lado del eje. */
  cruza: boolean;
  /** Donde la línea hombro→mano (prolongada hacia la mano) corta el eje, si lo corta. */
  corte: PuntoMarca | null;
};

/** Entrada de la mano respecto al eje del cuerpo (los dos con sus 2 puntos). */
export function entradaRespectoEje(entrada: PuntoMarca[], eje: PuntoMarca[]): EntradaEje | null {
  if (entrada.length !== 2 || eje.length !== 2) return null;
  const [a, b] = eje, [h, m] = entrada;
  const largoEje = Math.hypot(b.x - a.x, b.y - a.y), largoMano = Math.hypot(m.x - h.x, m.y - h.y);
  if (largoEje < 1 || largoMano < 1) return null;
  const u = { x: (b.x - a.x) / largoEje, y: (b.y - a.y) / largoEje };
  const v = { x: (m.x - h.x) / largoMano, y: (m.y - h.y) / largoMano };
  // Distancia con signo de cada punto al eje.
  const d = (p: PuntoMarca) => u.x * (p.y - a.y) - u.y * (p.x - a.x);
  const dh = d(h), dm = d(m);
  const abierto = deg(Math.acos(Math.min(1, Math.abs(u.x * v.x + u.y * v.y))));
  const cruza = dh !== 0 && Math.sign(dm) !== Math.sign(dh) && dm !== 0;
  const haciaEje = cruza || Math.abs(dm) < Math.abs(dh);
  const t = dh !== dm ? dh / (dh - dm) : -1;
  return {
    angulo: (Math.round(abierto * 10) / 10) * (haciaEje ? 1 : -1) + 0,
    cruza,
    corte: t > 0 ? { x: h.x + t * (m.x - h.x), y: h.y + t * (m.y - h.y) } : null,
  };
}

/** El eje del cuerpo vigente: el último marcado. */
export const ejeDe = (marcas: Marca[]) => marcas.filter((m) => m.tipo === "eje" && m.puntos.length === 2).at(-1)?.puntos ?? null;

/**
 * Valor de una marca con puntos: ángulo de codo o de cabeza (°), inclinación del cuerpo (°,
 * positiva = cadera más baja) o, en la entrada, el ángulo respecto al eje del cuerpo (necesita el eje).
 */
export function valorDeMarca(m: Marca, eje: PuntoMarca[] | null = null): number | null {
  const p = m.puntos;
  if (p.length !== INFO_MARCA[m.tipo].puntos.length || !p.length) return null;
  switch (m.tipo) {
    case "angulo":
    case "salida":
    case "cabeza":
      return Math.round(angulo(comoPunto(p[0]), comoPunto(p[1]), comoPunto(p[2])) * 10) / 10;
    case "cuerpo": {
      const [h, c] = p;
      if (Math.abs(c.x - h.x) < 1) return null;
      return Math.round(deg(Math.atan2(c.y - h.y, Math.abs(c.x - h.x))) * 10) / 10;
    }
    case "entrada":
      return eje ? (entradaRespectoEje(p, eje)?.angulo ?? null) : null;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Medidas y rangos
// ---------------------------------------------------------------------------

export const METRICAS_NATACION = ["codo_salida", "cabeza", "cuerpo", "entrada", "frecuencia", "respiracion"] as const;
export type MetricaNatacion = (typeof METRICAS_NATACION)[number];

export const INFO_METRICA_NATACION: Record<MetricaNatacion, { nombre: string; unidad: string; ayuda: string }> = {
  codo_salida: { nombre: "Codo antes de salir", unidad: "°", ayuda: "Extensión del codo justo antes de que la mano salga del agua. 180° = brazo estirado." },
  cabeza: { nombre: "Cabeza", unidad: "°", ayuda: "Ángulo oreja–hombro–cadera. 180° = alineada; menos = levantada." },
  cuerpo: { nombre: "Inclinación del cuerpo", unidad: "°", ayuda: "Cuánto más abajo va la cadera que el hombro." },
  entrada: { nombre: "Entrada de la mano", unidad: "°", ayuda: "Ángulo de la línea hombro→mano respecto al eje del cuerpo: positivo = va hacia el eje, negativo = abre hacia afuera." },
  frecuencia: { nombre: "Frecuencia de brazada", unidad: "brazadas/min", ayuda: "Contando las dos manos." },
  respiracion: { nombre: "Brazadas por respiración", unidad: "", ayuda: "Cada cuántas brazadas respira, en promedio." },
};

export type RangosNatacion = Record<MetricaNatacion, Rango>;

/** Rangos de partida, para revisar con el entrenador (crol de triatlón, video 2D). */
export const RANGOS_NATACION_INICIALES: RangosNatacion = {
  codo_salida: { min: 150, max: 180 },
  cabeza: null,
  cuerpo: { min: 0, max: 8 },
  entrada: { min: -5, max: 15 },
  frecuencia: null,
  respiracion: null,
};


/** Medidas de un lado (brazo) del atleta. */
export type LadoNatacion = Partial<Record<"codo_salida" | "entrada", ResultadoMetrica>> & { cruces: number; respiraciones: number };

export type ResumenNatacion = {
  metricas: Partial<Record<MetricaNatacion, ResultadoMetrica>>;
  izquierda: LadoNatacion;
  derecha: LadoNatacion;
};

const POR_LADO = { salida: "codo_salida", entrada: "entrada" } as const;
const METRICA_DE: Partial<Record<TipoMarca, MetricaNatacion>> = { ...POR_LADO, cabeza: "cabeza", cuerpo: "cuerpo" };

/** Frecuencia (brazadas/min, ambas manos) a partir de las entradas de mano marcadas. */
export function frecuenciaDe(entradas: { t: number; lado: Lado }[]): number | null {
  const lados = new Set(entradas.map((e) => e.lado));
  if (lados.size === 2) {
    const t = entradas.map((e) => e.t).sort((a, b) => a - b);
    return t.length >= 3 && t.at(-1)! > t[0] ? (60 * (t.length - 1)) / (t.at(-1)! - t[0]) : null;
  }
  // Un solo brazo marcado (típico en la toma lateral): cada ciclo son dos brazadas.
  const t = entradas.map((e) => e.t).sort((a, b) => a - b);
  return t.length >= 2 && t.at(-1)! > t[0] ? (2 * 60 * (t.length - 1)) / (t.at(-1)! - t[0]) : null;
}

/** Brazadas entre respiraciones seguidas; necesita las entradas de mano marcadas en ese tramo. */
export function brazadasPorRespiracion(respiraciones: number[], entradas: { t: number; lado: Lado }[]): number[] {
  const r = [...respiraciones].sort((a, b) => a - b);
  const ambos = new Set(entradas.map((e) => e.lado)).size === 2;
  const factor = ambos ? 1 : 2;
  const resultado: number[] = [];
  for (let k = 1; k < r.length; k++) {
    // Solo si hay marcas de mano antes y después del tramo (si no, el conteo quedaría corto).
    if (!entradas.some((e) => e.t <= r[k - 1]) || !entradas.some((e) => e.t >= r[k])) continue;
    const n = entradas.filter((e) => e.t > r[k - 1] && e.t <= r[k]).length * factor;
    if (n > 0) resultado.push(n);
  }
  return resultado;
}

export function resumirNatacion(marcas: Marca[], rangos: RangosNatacion): ResumenNatacion {
  const valores: Partial<Record<MetricaNatacion, number[]>> = {};
  const lados: Record<Lado, Partial<Record<keyof typeof POR_LADO, number[]>>> = { izquierda: {}, derecha: {} };
  const resumen: ResumenNatacion = {
    metricas: {},
    izquierda: { cruces: 0, respiraciones: 0 },
    derecha: { cruces: 0, respiraciones: 0 },
  };
  const eje = ejeDe(marcas);
  for (const m of marcas) {
    const metrica = METRICA_DE[m.tipo];
    const v = valorDeMarca(m, eje);
    if (!metrica || v === null) continue;
    (valores[metrica] ??= []).push(v);
    if (m.tipo in POR_LADO) (lados[m.lado][m.tipo as keyof typeof POR_LADO] ??= []).push(v);
    if (m.tipo === "entrada" && eje && entradaRespectoEje(m.puntos, eje)?.cruza) resumen[m.lado].cruces++;
  }
  for (const m of Object.keys(valores) as MetricaNatacion[]) {
    const r = resultado(valores[m]!, rangos[m]);
    if (r) resumen.metricas[m] = r;
  }
  for (const l of ["izquierda", "derecha"] as const) {
    for (const [tipo, metrica] of Object.entries(POR_LADO) as [keyof typeof POR_LADO, (typeof POR_LADO)[keyof typeof POR_LADO]][]) {
      const r = lados[l][tipo] ? resultado(lados[l][tipo]!, rangos[metrica]) : undefined;
      if (r) resumen[l][metrica] = r;
    }
  }

  const entradas = marcas.filter((m) => m.tipo === "brazada");
  const resp = marcas.filter((m) => m.tipo === "respiracion");
  for (const r of resp) resumen[r.lado].respiraciones++;
  const f = frecuenciaDe(entradas);
  if (f !== null) {
    const v = Math.round(f);
    resumen.metricas.frecuencia = { promedio: v, min: v, max: v, muestras: entradas.length, estado: resultado([v], rangos.frecuencia)!.estado };
  }
  const porResp = resultado(brazadasPorRespiracion(resp.map((r) => r.t), entradas), rangos.respiracion);
  if (porResp) resumen.metricas.respiracion = porResp;
  return resumen;
}

// ---------------------------------------------------------------------------
// Lo que se guarda
// ---------------------------------------------------------------------------

/** Análisis guardado en test_atleta.analisis (tipo tecnico_natacion). */
export type AnalisisNatacion = { version: 1; deporte: "natacion"; vista: Vista; rangos: RangosNatacion; resumen: ResumenNatacion };

const ESTADO_TEXTO = { bien: "", limite: " (en el límite)", fuera: " (fuera de rango)", info: "" } as const;

/** Texto corto para la ficha y el historial de tests. */
export function textoResumenNatacion(a: AnalisisNatacion): string {
  const partes = METRICAS_NATACION.flatMap((m) => {
    const v = a.resumen.metricas[m];
    if (!v) return [];
    const { nombre, unidad } = INFO_METRICA_NATACION[m];
    const u = unidad === "°" ? "°" : unidad === "%" ? " %" : unidad ? ` ${unidad}` : "";
    return [`${nombre.toLowerCase()} ${Math.round(v.promedio * 10) / 10}${u}${ESTADO_TEXTO[v.estado]}`];
  });
  const cruces = a.resumen.izquierda.cruces + a.resumen.derecha.cruces;
  const resp = a.resumen.izquierda.respiraciones + a.resumen.derecha.respiraciones;
  const extra = [
    cruces ? `La mano cruza el eje del cuerpo ${cruces} ${cruces === 1 ? "vez" : "veces"}.` : "",
    resp ? `Respira ${a.resumen.izquierda.respiraciones} a la izquierda y ${a.resumen.derecha.respiraciones} a la derecha.` : "",
  ].filter(Boolean);
  return `Video ${a.vista} de crol. ${partes.length ? `${partes.join(", ")}.` : "Sin medidas."}${extra.length ? ` ${extra.join(" ")}` : ""}`;
}
