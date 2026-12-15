/**
 * Zonas de entrenamiento calculadas a partir de los umbrales del atleta.
 * Funciones puras: reciben el umbral guardado y devuelven las 5 zonas listas para mostrar.
 *
 * - Bici, potencia: 5 zonas de Coggan sobre el FTP (% del FTP).
 * - Bici y trote, frecuencia cardiaca: 5 zonas de Coggan sobre la FC umbral (% de la FC umbral).
 * - Trote, ritmo: 5 zonas sobre el ritmo umbral (% del tiempo por km del ritmo umbral).
 * - Natación: 5 zonas sobre la velocidad crítica de nado (CSS), en segundos por 100 m de diferencia.
 */

import { formatearRitmo } from "@/lib/medidas";

export type Zona = {
  numero: 1 | 2 | 3 | 4 | 5;
  nombre: string;
  /** Rango listo para mostrar, con unidad. */
  rango: string;
};

const NOMBRES_COGGAN = ["Recuperación activa", "Resistencia", "Tempo", "Umbral", "VO2 máx"] as const;

function numero(i: number) {
  return (i + 1) as Zona["numero"];
}

// ---------------------------------------------------------------------------
// Coggan: potencia y frecuencia cardiaca
// ---------------------------------------------------------------------------

/** Coggan, potencia: límites superiores de Z1 a Z4 y el tope que se muestra para Z5 (% del FTP). */
const COGGAN_POTENCIA = { z1: 0.55, z2: 0.75, z3: 0.9, z4: 1.05, z5: 1.2 };

/**
 * 5 zonas de potencia de Coggan. Por encima del 120 % del FTP Coggan sigue con Z6 (capacidad
 * anaeróbica) y Z7 (neuromuscular), que aquí no se muestran.
 */
export function zonasPotencia(ftp: number): Zona[] {
  const w = (p: number) => Math.round(ftp * p);
  const { z1, z2, z3, z4, z5 } = COGGAN_POTENCIA;
  const rangos = [
    `hasta ${w(z1)} W`,
    `${w(z1) + 1}–${w(z2)} W`,
    `${w(z2) + 1}–${w(z3)} W`,
    `${w(z3) + 1}–${w(z4)} W`,
    `${w(z4) + 1}–${w(z5)} W`,
  ];
  return rangos.map((rango, i) => ({ numero: numero(i), nombre: NOMBRES_COGGAN[i], rango }));
}

/** Coggan, frecuencia cardiaca: límites superiores de Z1 a Z4 (% de la FC umbral). */
const COGGAN_FC = { z1: 0.68, z2: 0.83, z3: 0.94, z4: 1.05 };

/** 5 zonas de frecuencia cardiaca de Coggan sobre la FC umbral. */
export function zonasFrecuencia(fcUmbral: number): Zona[] {
  const ppm = (p: number) => Math.round(fcUmbral * p);
  const { z1, z2, z3, z4 } = COGGAN_FC;
  const rangos = [
    `hasta ${ppm(z1)} ppm`,
    `${ppm(z1) + 1}–${ppm(z2)} ppm`,
    `${ppm(z2) + 1}–${ppm(z3)} ppm`,
    `${ppm(z3) + 1}–${ppm(z4)} ppm`,
    `más de ${ppm(z4)} ppm`,
  ];
  return rangos.map((rango, i) => ({ numero: numero(i), nombre: NOMBRES_COGGAN[i], rango }));
}

// ---------------------------------------------------------------------------
// Trote: ritmo
// ---------------------------------------------------------------------------

/**
 * Ritmo de carrera: límites entre zonas como % del tiempo por km del ritmo umbral
 * (un % mayor es más lento). Z1 más lento que 129 %, Z5 más rápido que 99 %.
 */
const RITMO_CARRERA = { z1: 1.29, z2: 1.14, z3: 1.06, z4: 0.99 };

/** 5 zonas de ritmo de carrera, de la más suave a la más rápida, en min/km. */
export function zonasRitmoCarrera(ritmoUmbral: number): Zona[] {
  const r = (p: number) => formatearRitmo(ritmoUmbral * p);
  const { z1, z2, z3, z4 } = RITMO_CARRERA;
  const rangos = [
    `más lento que ${r(z1)} /km`,
    `${r(z2)}–${r(z1)} /km`,
    `${r(z3)}–${r(z2)} /km`,
    `${r(z4)}–${r(z3)} /km`,
    `más rápido que ${r(z4)} /km`,
  ];
  return rangos.map((rango, i) => ({ numero: numero(i), nombre: NOMBRES_COGGAN[i], rango }));
}

// ---------------------------------------------------------------------------
// Natación: velocidad crítica de nado (CSS)
// ---------------------------------------------------------------------------

/**
 * Natación: límites entre zonas en segundos por 100 m respecto a la CSS
 * (positivo es más lento). Z4 es el ritmo CSS, de 2 s más rápido a 3 s más lento.
 */
const CSS_SEGUNDOS = { z1: 15, z2: 8, z3: 3, z4: -2 };

const NOMBRES_NATACION = ["Recuperación", "Resistencia aeróbica", "Tempo", "Umbral (CSS)", "VO2 máx"] as const;

/** 5 zonas de natación sobre la CSS, en min por 100 m. */
export function zonasNatacion(css: number): Zona[] {
  const r = (s: number) => formatearRitmo(css + s);
  const { z1, z2, z3, z4 } = CSS_SEGUNDOS;
  const rangos = [
    `más lento que ${r(z1)} /100 m`,
    `${r(z2)}–${r(z1)} /100 m`,
    `${r(z3)}–${r(z2)} /100 m`,
    `${r(z4)}–${r(z3)} /100 m`,
    `más rápido que ${r(z4)} /100 m`,
  ];
  return rangos.map((rango, i) => ({ numero: numero(i), nombre: NOMBRES_NATACION[i], rango }));
}

/**
 * Test de velocidad crítica de nado: 400 m y 200 m a máximo esfuerzo sostenido.
 * CSS (segundos por 100 m) = (tiempo 400 − tiempo 200) / 2.
 */
export function calcularCss(tiempo400: number, tiempo200: number): number {
  return (tiempo400 - tiempo200) / 2;
}

export type ResultadoCss = { ok: true; css: number } | { ok: false; error: string };

/**
 * Revisa que los tiempos del test tengan sentido antes de calcular la CSS (en segundos).
 * El 400 debe tardar entre 2 y 2,6 veces el 200: fuera de eso casi siempre es un error al escribirlos.
 */
export function validarTestCss(tiempo400: number, tiempo200: number): ResultadoCss {
  if (tiempo400 <= tiempo200) return { ok: false, error: "El 400 m debe tardar más que el 200 m." };
  const proporcion = tiempo400 / tiempo200;
  if (proporcion < 2 || proporcion > 2.6) {
    return { ok: false, error: "Revisa los tiempos: el 400 m suele tardar entre 2 y 2,6 veces el 200 m." };
  }
  const css = Math.round(calcularCss(tiempo400, tiempo200));
  if (css < 50 || css > 300) return { ok: false, error: "La CSS resultante está fuera de lo razonable (0:50 a 5:00 /100 m)." };
  return { ok: true, css };
}
