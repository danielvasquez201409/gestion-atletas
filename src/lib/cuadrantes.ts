/**
 * Análisis por cuadrantes de Coggan (Quadrant Analysis): fuerza efectiva media en el pedal
 * (AEPF) contra velocidad circunferencial del pedal (CPV), con el cruce en FTP y cadencia de
 * umbral. Funciones puras, con pruebas.
 */
import type { MuestraFit } from "@/lib/fit";

// ---------------------------------------------------------------------------
// Fórmulas
// ---------------------------------------------------------------------------

/** AEPF (N) = potencia · 60 / (cadencia · 2π · L), con L = biela en metros. */
export function aepf(potencia: number, cadencia: number, bielaM: number): number {
  return (potencia * 60) / (cadencia * 2 * Math.PI * bielaM);
}

/** CPV (m/s) = cadencia · L · 2π / 60. */
export function cpv(cadencia: number, bielaM: number): number {
  return (cadencia * bielaM * 2 * Math.PI) / 60;
}

export const CUADRANTES = ["q1", "q2", "q3", "q4"] as const;
export type Cuadrante = (typeof CUADRANTES)[number];

export const INFO_CUADRANTE: Record<Cuadrante, { nombre: string; descripcion: string }> = {
  q1: { nombre: "QI", descripcion: "Fuerza alta, velocidad alta (sprints, ataques)" },
  q2: { nombre: "QII", descripcion: "Fuerza alta, velocidad baja (subidas, arranques)" },
  q3: { nombre: "QIII", descripcion: "Fuerza baja, velocidad baja (recuperación, rodaje suave)" },
  q4: { nombre: "QIV", descripcion: "Fuerza baja, velocidad alta (cadencia alta, grupo, bajadas)" },
};

/** Cuadrante de un punto respecto al cruce (en el cruce exacto cuenta como "alta"). */
export function cuadranteDe(f: number, v: number, cruce: { aepf: number; cpv: number }): Cuadrante {
  const fuerte = f >= cruce.aepf, rapido = v >= cruce.cpv;
  return fuerte ? (rapido ? "q1" : "q2") : rapido ? "q4" : "q3";
}

// ---------------------------------------------------------------------------
// Serie por segundo
// ---------------------------------------------------------------------------

/** Hueco máximo entre registros que se rellena con el valor anterior (registro inteligente). */
export const HUECO_MAXIMO = 5;

export type Segundo = { potencia: number | null; cadencia: number | null };

/**
 * Pasa los registros del .fit a un valor por segundo. Los huecos cortos (≤ 5 s, típicos del
 * registro inteligente) se rellenan con el valor anterior; los largos (pausas) quedan vacíos.
 */
export function porSegundo(muestras: MuestraFit[]): Segundo[] {
  if (!muestras.length) return [];
  const fin = muestras.at(-1)!.t;
  const serie: Segundo[] = Array.from({ length: fin + 1 }, () => ({ potencia: null, cadencia: null }));
  for (let i = 0; i < muestras.length; i++) {
    const m = muestras[i];
    const siguiente = i + 1 < muestras.length ? muestras[i + 1].t : m.t + 1;
    const hasta = siguiente - m.t <= HUECO_MAXIMO ? siguiente : m.t + 1;
    for (let s = Math.max(0, m.t); s < hasta && s <= fin; s++) serie[s] = { potencia: m.potencia, cadencia: m.cadencia };
  }
  return serie;
}

export type Faltante = "potencia" | "cadencia";

/** Qué le falta al archivo para el análisis (sin potencia o sin cadencia en casi todo). */
export function faltantes(serie: Segundo[]): Faltante[] {
  const conPotencia = serie.filter((s) => (s.potencia ?? 0) > 0).length;
  const conCadencia = serie.filter((s) => (s.cadencia ?? 0) > 0).length;
  const minimo = Math.max(30, serie.length * 0.05);
  return [...(conPotencia < minimo ? (["potencia"] as const) : []), ...(conCadencia < minimo ? (["cadencia"] as const) : [])];
}

/** Ventana continua de `duracion` segundos con mayor potencia media (los vacíos cuentan como 0). */
export function mejorVentana(serie: Segundo[], duracion: number, hasta = serie.length): { inicio: number; fin: number; media: number } | null {
  const n = Math.min(hasta, serie.length);
  if (duracion <= 0 || n < duracion) return null;
  let suma = 0;
  for (let i = 0; i < duracion; i++) suma += serie[i].potencia ?? 0;
  let mejor = { inicio: 0, suma };
  for (let i = duracion; i < n; i++) {
    suma += (serie[i].potencia ?? 0) - (serie[i - duracion].potencia ?? 0);
    if (suma > mejor.suma) mejor = { inicio: i - duracion + 1, suma };
  }
  return { inicio: mejor.inicio, fin: mejor.inicio + duracion, media: mejor.suma / duracion };
}

/** Potencia media de un tramo [inicio, fin) (los vacíos cuentan como 0, como en el test). */
export function potenciaMedia(serie: Segundo[], inicio: number, fin: number): number | null {
  const tramo = serie.slice(Math.max(0, inicio), Math.min(serie.length, fin));
  return tramo.length ? tramo.reduce((a, s) => a + (s.potencia ?? 0), 0) / tramo.length : null;
}

/** Cadencia media de un tramo, sin ceros ni vacíos. */
export function cadenciaMedia(serie: Segundo[], inicio: number, fin: number): number | null {
  const c = serie.slice(Math.max(0, inicio), Math.min(serie.length, fin)).flatMap((s) => ((s.cadencia ?? 0) > 0 ? [s.cadencia!] : []));
  return c.length ? c.reduce((a, b) => a + b, 0) / c.length : null;
}

// ---------------------------------------------------------------------------
// Protocolos de FTP
// ---------------------------------------------------------------------------

export const PROTOCOLOS = ["20min", "rampa", "manual"] as const;
export type Protocolo = (typeof PROTOCOLOS)[number];
export const NOMBRE_PROTOCOLO: Record<Protocolo, string> = { "20min": "20 min", rampa: "Rampa", manual: "Manual" };

/** FTP = 95 % de la media de 20 min, o 75 % del mejor minuto en rampa. */
export const FACTOR_FTP: Record<Exclude<Protocolo, "manual">, number> = { "20min": 0.95, rampa: 0.75 };

/** Tramo del test detectado automáticamente según el protocolo (20 min o mejor minuto). */
export function detectarTramo(serie: Segundo[], protocolo: Protocolo): { inicio: number; fin: number; media: number } | null {
  if (protocolo === "manual") return null;
  return mejorVentana(serie, protocolo === "20min" ? 20 * 60 : 60);
}

/** FTP sugerido a partir de la potencia media del tramo. */
export function ftpSugerido(protocolo: Protocolo, mediaTramo: number): number | null {
  return protocolo === "manual" ? null : Math.round(mediaTramo * FACTOR_FTP[protocolo]);
}

/**
 * ¿Hubo un esfuerzo máximo de 5 min antes del tramo de 20 min? Se sugiere "sí" si el mejor
 * bloque de 5 min antes del tramo supera en 5 % la media de los 20 min.
 */
export function esfuerzo5Previo(serie: Segundo[], inicio20: number, media20: number): { media: number; sugerido: boolean } | null {
  const v = mejorVentana(serie, 5 * 60, inicio20);
  return v ? { media: Math.round(v.media), sugerido: v.media >= media20 * 1.05 } : null;
}

// ---------------------------------------------------------------------------
// Análisis
// ---------------------------------------------------------------------------

export type PuntoCuadrante = { cpv: number; aepf: number };

export type ResultadoCuadrantes = {
  cruce: { aepf: number; cpv: number };
  /** % del tiempo pedaleando en cada cuadrante (suman 100). */
  porcentajes: Record<Cuadrante, number>;
  segundosPedaleando: number;
  puntos: PuntoCuadrante[];
};

/**
 * Analiza el tramo [inicio, fin): un punto por segundo con potencia y cadencia mayores que 0.
 * Lanza un Error si faltan datos.
 */
export function analizarCuadrantes(
  serie: Segundo[],
  { inicio, fin, ftp, cadenciaUmbral, bielaMm }: { inicio: number; fin: number; ftp: number; cadenciaUmbral: number; bielaMm: number },
): ResultadoCuadrantes {
  if (!(bielaMm > 0)) throw new Error("Falta el largo de biela del atleta.");
  if (!(ftp > 0)) throw new Error("Falta el FTP.");
  if (!(cadenciaUmbral > 0)) throw new Error("Falta la cadencia de umbral.");
  const L = bielaMm / 1000;
  const cruce = { aepf: aepf(ftp, cadenciaUmbral, L), cpv: cpv(cadenciaUmbral, L) };
  const cuenta: Record<Cuadrante, number> = { q1: 0, q2: 0, q3: 0, q4: 0 };
  const puntos: PuntoCuadrante[] = [];
  for (const s of serie.slice(Math.max(0, inicio), Math.min(serie.length, fin))) {
    if (!s.potencia || !s.cadencia || s.potencia <= 0 || s.cadencia <= 0) continue;
    const p = { cpv: cpv(s.cadencia, L), aepf: aepf(s.potencia, s.cadencia, L) };
    puntos.push(p);
    cuenta[cuadranteDe(p.aepf, p.cpv, cruce)]++;
  }
  if (!puntos.length) throw new Error("En el tramo elegido no hay segundos con potencia y cadencia.");
  const n = puntos.length;
  const porcentajes = Object.fromEntries(CUADRANTES.map((q) => [q, Math.round((1000 * cuenta[q]) / n) / 10])) as Record<Cuadrante, number>;
  return { cruce, porcentajes, segundosPedaleando: n, puntos };
}

/**
 * Tramo de una rampa: termina con el mejor minuto (el fallo) y empieza donde la potencia deja
 * de subir minuto a minuto hacia atrás (así queda fuera el calentamiento, que es plano).
 */
export function detectarRampa(serie: Segundo[]): { inicio: number; fin: number; media: number } | null {
  const mejor = mejorVentana(serie, 60);
  if (!mejor) return null;
  let inicio = mejor.inicio;
  let actual = mejor.media;
  while (inicio - 60 >= 0) {
    const previo = potenciaMedia(serie, inicio - 60, inicio)!;
    if (previo >= actual * 0.99 || previo <= 0) break;
    // Ese minuto entra solo si también subía respecto al anterior (el calentamiento es plano).
    const antes = inicio - 120 >= 0 ? potenciaMedia(serie, inicio - 120, inicio - 60)! : null;
    if (antes !== null && antes >= previo * 0.99) break;
    inicio -= 60;
    actual = previo;
  }
  return { inicio, fin: mejor.fin, media: mejor.media };
}

export type ResumenComparable = { tipo: "test" | "carrera" | "entrenamiento"; protocolo: Protocolo | null };

/** Aviso al comparar dos análisis: tests de protocolos distintos, o una rampa. */
export function avisoComparacion(a: ResumenComparable, b: ResumenComparable): string | null {
  if (a.tipo === "test" && b.tipo === "test" && a.protocolo !== b.protocolo) {
    return `Son tests de protocolos distintos (${NOMBRE_PROTOCOLO[a.protocolo!]} y ${NOMBRE_PROTOCOLO[b.protocolo!]}): el FTP y los cuadrantes no se comparan uno a uno.`;
  }
  if (a.protocolo === "rampa" || b.protocolo === "rampa") {
    return "Uno de los análisis es una rampa: úsalo como referencia de FTP, no para interpretar el perfil por cuadrantes.";
  }
  return null;
}

/** Test de referencia para una carrera o entrenamiento: el más reciente hasta su fecha. */
export function referenciaPorFecha<T extends { fecha: string }>(tests: T[], fecha: string): T | null {
  return tests.filter((t) => t.fecha <= fecha).sort((x, y) => (x.fecha < y.fecha ? 1 : x.fecha > y.fecha ? -1 : 0))[0] ?? null;
}

/** Segundos como "h:mm:ss" o "m:ss". */
export function formatearDuracion(s: number): string {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.floor(s % 60);
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${String(x).padStart(2, "0")}`;
}

/** Lee "m:ss", "h:mm:ss" o segundos. null si no se entiende. */
export function leerDuracion(texto: string): number | null {
  const partes = texto.trim().split(":");
  if (!partes.length || partes.length > 3 || partes.some((p) => !/^\d+$/.test(p))) return null;
  return partes.reduce((a, p) => a * 60 + Number(p), 0);
}

export const AVISO_RAMPA = "Rampa: usar como referencia de FTP, no para interpretar el perfil por cuadrantes";
