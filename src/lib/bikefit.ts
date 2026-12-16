/**
 * Análisis biomecánico de bici a partir de los puntos del cuerpo detectados en un video.
 * Funciones puras (sin navegador ni base de datos), con pruebas en bikefit.test.ts.
 *
 * Convenciones:
 * - Rodilla: grados de flexión (0° = pierna estirada).
 * - Cadera: ángulo hombro–cadera–rodilla (cerrado; el mínimo de cada pedalada).
 * - Tronco: inclinación de la línea cadera→hombro respecto a la horizontal (0° = horizontal).
 * - Hombro: ángulo codo–hombro–cadera.
 * - Tobillo: ángulo rodilla–tobillo–punta del pie; se informa su rango de movimiento.
 */

/** Punto en píxeles del video (y crece hacia abajo). */
export type Punto = { x: number; y: number; visible: number };

/** Índices de MediaPipe Pose (33 puntos). Izquierda = impares. */
export const PUNTOS = {
  izquierda: { hombro: 11, codo: 13, muneca: 15, cadera: 23, rodilla: 25, tobillo: 27, talon: 29, pie: 31 },
  derecha: { hombro: 12, codo: 14, muneca: 16, cadera: 24, rodilla: 26, tobillo: 28, talon: 30, pie: 32 },
} as const;

export type Lado = keyof typeof PUNTOS;
export type Articulacion = keyof (typeof PUNTOS)["izquierda"];

export const MODALIDADES = ["ruta", "tri_larga"] as const;
export type Modalidad = (typeof MODALIDADES)[number];
export const NOMBRE_MODALIDAD: Record<Modalidad, string> = { ruta: "Ruta", tri_larga: "Triatlón larga distancia" };

export const METRICAS = ["rodilla_abajo", "rodilla_arriba", "cadera", "tronco", "hombro", "tobillo"] as const;
export type Metrica = (typeof METRICAS)[number];

export const INFO_METRICA: Record<Metrica, { nombre: string; ayuda: string }> = {
  rodilla_abajo: { nombre: "Rodilla abajo", ayuda: "Flexión de rodilla en su máxima extensión (pedal abajo)." },
  rodilla_arriba: { nombre: "Rodilla arriba", ayuda: "Flexión máxima de rodilla (pedal arriba)." },
  cadera: { nombre: "Cadera cerrada", ayuda: "Ángulo hombro–cadera–rodilla en su punto más cerrado." },
  tronco: { nombre: "Tronco", ayuda: "Inclinación del tronco respecto a la horizontal." },
  hombro: { nombre: "Hombro", ayuda: "Ángulo entre el brazo y el tronco." },
  tobillo: { nombre: "Tobillo (rango)", ayuda: "Cuánto se mueve el tobillo en cada pedalada. Solo informativo." },
};

/** Rango de referencia; null = solo informativo. */
export type Rango = { min: number; max: number } | null;
export type Rangos = Record<Modalidad, Record<Metrica, Rango>>;

/** Rangos de partida (revisados con el entrenador el 16 dic 2026). */
export const RANGOS_INICIALES: Rangos = {
  ruta: {
    rodilla_abajo: { min: 33, max: 43 },
    rodilla_arriba: { min: 105, max: 115 },
    cadera: { min: 45, max: 60 },
    tronco: { min: 30, max: 45 },
    hombro: { min: 80, max: 95 },
    tobillo: null,
  },
  tri_larga: {
    rodilla_abajo: { min: 33, max: 43 },
    rodilla_arriba: { min: 105, max: 115 },
    cadera: { min: 45, max: 55 },
    tronco: { min: 15, max: 25 },
    hombro: { min: 85, max: 95 },
    tobillo: null,
  },
};

/** Grados fuera del rango que se marcan "en el límite" (error típico del video 2D: 3–6°). */
export const TOLERANCIA = 3;

/** Visibilidad mínima de un punto para usarlo. */
const VISIBLE_MIN = 0.5;

// ---------------------------------------------------------------------------
// Geometría
// ---------------------------------------------------------------------------

/** Ángulo en b (grados, 0–180) formado por a–b–c. */
export function angulo(a: Punto, b: Punto, c: Punto): number {
  const v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y;
  const n = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (n === 0) return NaN;
  const cos = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / n));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** Inclinación (0–90°) de la línea a→b respecto a la horizontal. */
export function inclinacion(a: Punto, b: Punto): number {
  const ang = (Math.atan2(Math.abs(b.y - a.y), Math.abs(b.x - a.x)) * 180) / Math.PI;
  return ang;
}

/** Distancia con signo del punto p a la recta a→b, dividida por la longitud de referencia. */
export function desvioRelativo(p: Punto, a: Punto, b: Punto, referencia: number): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const largo = Math.hypot(dx, dy);
  if (largo === 0 || referencia === 0) return NaN;
  return ((dx * (a.y - p.y) - dy * (a.x - p.x)) / largo) / referencia;
}

// ---------------------------------------------------------------------------
// Cuadros
// ---------------------------------------------------------------------------

/** Un cuadro del video: tiempo en segundos y los 33 puntos en píxeles (o null si no hay persona). */
export type Cuadro = { t: number; puntos: Punto[] | null };

/** Ángulos de un cuadro para el lado indicado (NaN si algún punto no se ve bien). */
export type AngulosCuadro = { t: number; rodilla: number; cadera: number; tronco: number; hombro: number; tobillo: number };

/** El lado que mira a la cámara: el de puntos más visibles en todo el video. */
export function ladoVisible(cuadros: Cuadro[]): Lado {
  let izq = 0, der = 0;
  for (const c of cuadros) {
    if (!c.puntos) continue;
    for (const art of ["hombro", "cadera", "rodilla", "tobillo"] as const) {
      izq += c.puntos[PUNTOS.izquierda[art]]?.visible ?? 0;
      der += c.puntos[PUNTOS.derecha[art]]?.visible ?? 0;
    }
  }
  return izq >= der ? "izquierda" : "derecha";
}

export function angulosDeCuadro(c: Cuadro, lado: Lado): AngulosCuadro {
  const vacio = { t: c.t, rodilla: NaN, cadera: NaN, tronco: NaN, hombro: NaN, tobillo: NaN };
  if (!c.puntos) return vacio;
  const i = PUNTOS[lado];
  const p = (art: Articulacion) => c.puntos![i[art]];
  const ok = (...arts: Articulacion[]) => arts.every((a) => (p(a)?.visible ?? 0) >= VISIBLE_MIN);
  return {
    t: c.t,
    rodilla: ok("cadera", "rodilla", "tobillo") ? 180 - angulo(p("cadera"), p("rodilla"), p("tobillo")) : NaN,
    cadera: ok("hombro", "cadera", "rodilla") ? angulo(p("hombro"), p("cadera"), p("rodilla")) : NaN,
    tronco: ok("hombro", "cadera") ? inclinacion(p("cadera"), p("hombro")) : NaN,
    hombro: ok("codo", "hombro", "cadera") ? angulo(p("codo"), p("hombro"), p("cadera")) : NaN,
    tobillo: ok("rodilla", "tobillo", "pie") ? angulo(p("rodilla"), p("tobillo"), p("pie")) : NaN,
  };
}

/** Promedio móvil centrado que ignora los NaN. */
export function suavizar(valores: number[], radio = 1): number[] {
  return valores.map((_, i) => {
    let s = 0, n = 0;
    for (let j = i - radio; j <= i + radio; j++) {
      const v = valores[j];
      if (v !== undefined && Number.isFinite(v)) { s += v; n++; }
    }
    return n ? s / n : NaN;
  });
}

// ---------------------------------------------------------------------------
// Pedaladas
// ---------------------------------------------------------------------------

/** Una pedalada: de una máxima extensión de rodilla (pedal abajo) a la siguiente. */
export type Pedalada = { inicio: number; fin: number; abajo: number; arriba: number; tAbajo: number; tArriba: number };

/**
 * Corta la señal de flexión de rodilla en pedaladas. Busca los mínimos (pedal abajo)
 * separados al menos por `separacionMin` segundos y con una subida de `amplitudMin` grados entre ellos.
 */
export function detectarPedaladas(
  tiempos: number[],
  flexion: number[],
  { separacionMin = 0.4, amplitudMin = 30 }: { separacionMin?: number; amplitudMin?: number } = {},
): Pedalada[] {
  const s = suavizar(flexion, 1);
  const minimos: number[] = [];
  for (let i = 1; i < s.length - 1; i++) {
    const v = s[i];
    if (!Number.isFinite(v)) continue;
    // mínimo local en una ventana de ±separacionMin/2
    let esMin = true;
    for (let j = i - 1; j >= 0 && tiempos[i] - tiempos[j] < separacionMin / 2; j--) if (s[j] < v) { esMin = false; break; }
    if (esMin) for (let j = i + 1; j < s.length && tiempos[j] - tiempos[i] < separacionMin / 2; j++) if (s[j] < v) { esMin = false; break; }
    if (!esMin) continue;
    const previo = minimos.at(-1);
    if (previo !== undefined && tiempos[i] - tiempos[previo] < separacionMin) {
      if (v < s[previo]) minimos[minimos.length - 1] = i;
      continue;
    }
    minimos.push(i);
  }
  const pedaladas: Pedalada[] = [];
  for (let k = 0; k + 1 < minimos.length; k++) {
    const a = minimos[k], b = minimos[k + 1];
    let iMax = a;
    for (let j = a; j <= b; j++) if (Number.isFinite(s[j]) && s[j] > s[iMax]) iMax = j;
    const abajo = Math.min(s[a], s[b]);
    if (s[iMax] - abajo < amplitudMin) continue;
    // La señal suavizada ubica los extremos; el valor se lee sin suavizar para no achicar el rango.
    const crudo = (i: number) => (Number.isFinite(flexion[i]) ? flexion[i] : s[i]);
    pedaladas.push({ inicio: tiempos[a], fin: tiempos[b], abajo: crudo(a), arriba: crudo(iMax), tAbajo: tiempos[a], tArriba: tiempos[iMax] });
  }
  return pedaladas;
}

// ---------------------------------------------------------------------------
// Resumen
// ---------------------------------------------------------------------------

export type Estado = "bien" | "limite" | "fuera" | "info";

export type ResultadoMetrica = { promedio: number; min: number; max: number; muestras: number; estado: Estado };

export type ResumenLateral = {
  lado: Lado;
  pedaladas: number;
  cadencia: number | null;
  metricas: Partial<Record<Metrica, ResultadoMetrica>>;
  /** Tiempos (s) de una pedalada típica, para ir a "pedal abajo" y "pedal arriba". */
  ejemplo: { abajo: number; arriba: number } | null;
};

export function estadoDe(valor: number, rango: Rango): Estado {
  if (!rango) return "info";
  if (valor >= rango.min && valor <= rango.max) return "bien";
  if (valor >= rango.min - TOLERANCIA && valor <= rango.max + TOLERANCIA) return "limite";
  return "fuera";
}

export function resultado(valores: number[], rango: Rango): ResultadoMetrica | undefined {
  const v = valores.filter(Number.isFinite);
  if (!v.length) return undefined;
  const promedio = v.reduce((a, b) => a + b, 0) / v.length;
  return {
    promedio: Math.round(promedio * 10) / 10,
    min: Math.round(Math.min(...v) * 10) / 10,
    max: Math.round(Math.max(...v) * 10) / 10,
    muestras: v.length,
    estado: estadoDe(promedio, rango),
  };
}

/** Resumen de la vista lateral: un valor por pedalada para cada métrica, y su promedio. */
export function resumirLateral(cuadros: Cuadro[], rangos: Record<Metrica, Rango>, lado = ladoVisible(cuadros)): ResumenLateral {
  const angs = cuadros.map((c) => angulosDeCuadro(c, lado));
  const tiempos = angs.map((a) => a.t);
  const pedaladas = detectarPedaladas(tiempos, angs.map((a) => a.rodilla));

  const porPedalada = (campo: keyof Omit<AngulosCuadro, "t">, f: (vals: number[]) => number) =>
    pedaladas.map((p) => {
      const vals = angs.filter((a) => a.t >= p.inicio && a.t <= p.fin).map((a) => a[campo]).filter(Number.isFinite);
      return vals.length ? f(vals) : NaN;
    });
  const suaveCadera = suavizar(angs.map((a) => a.cadera), 1);
  const caderaMin = pedaladas.map((p) => {
    const vals = suaveCadera.filter((_, i) => tiempos[i] >= p.inicio && tiempos[i] <= p.fin && Number.isFinite(suaveCadera[i]));
    return vals.length ? Math.min(...vals) : NaN;
  });
  const promedio = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

  // Pedalada típica: la de extensión más cercana a la mediana.
  const ordenadas = [...pedaladas].sort((a, b) => a.abajo - b.abajo);
  const tipica = ordenadas[Math.floor(ordenadas.length / 2)];

  const duracion = pedaladas.length ? pedaladas.at(-1)!.fin - pedaladas[0].inicio : 0;
  return {
    lado,
    pedaladas: pedaladas.length,
    cadencia: duracion > 0 ? Math.round((pedaladas.length / duracion) * 60) : null,
    metricas: {
      rodilla_abajo: resultado(pedaladas.map((p) => p.abajo), rangos.rodilla_abajo),
      rodilla_arriba: resultado(pedaladas.map((p) => p.arriba), rangos.rodilla_arriba),
      cadera: resultado(caderaMin, rangos.cadera),
      tronco: resultado(porPedalada("tronco", promedio), rangos.tronco),
      hombro: resultado(porPedalada("hombro", promedio), rangos.hombro),
      tobillo: resultado(porPedalada("tobillo", (v) => Math.max(...v) - Math.min(...v)), rangos.tobillo),
    },
    ejemplo: tipica ? { abajo: tipica.tAbajo, arriba: tipica.tArriba } : null,
  };
}

// ---------------------------------------------------------------------------
// Vista frontal
// ---------------------------------------------------------------------------

/** Desvío lateral de cada rodilla respecto a la línea cadera–tobillo, en % del largo de la pierna baja. */
export type ResumenFrontal = Record<Lado, { promedio: number; recorrido: number; muestras: number } | null> & {
  diferencia: number | null;
};

export function resumirFrontal(cuadros: Cuadro[]): ResumenFrontal {
  const lados = {} as Record<Lado, { promedio: number; recorrido: number; muestras: number } | null>;
  for (const lado of ["izquierda", "derecha"] as const) {
    const i = PUNTOS[lado];
    const valores: number[] = [];
    for (const c of cuadros) {
      if (!c.puntos) continue;
      const [cad, rod, tob] = [c.puntos[i.cadera], c.puntos[i.rodilla], c.puntos[i.tobillo]];
      if (![cad, rod, tob].every((p) => p && p.visible >= VISIBLE_MIN)) continue;
      // Positivo = rodilla hacia afuera del cuerpo, en los dos lados.
      const signo = lado === "izquierda" ? 1 : -1;
      const d = desvioRelativo(rod, cad, tob, Math.hypot(rod.x - tob.x, rod.y - tob.y));
      if (Number.isFinite(d)) valores.push(signo * d * 100);
    }
    lados[lado] = valores.length
      ? {
          promedio: Math.round((valores.reduce((a, b) => a + b, 0) / valores.length) * 10) / 10,
          recorrido: Math.round((Math.max(...valores) - Math.min(...valores)) * 10) / 10,
          muestras: valores.length,
        }
      : null;
  }
  const diferencia =
    lados.izquierda && lados.derecha ? Math.round(Math.abs(lados.izquierda.recorrido - lados.derecha.recorrido) * 10) / 10 : null;
  return { ...lados, diferencia };
}

/** Diferencia de recorrido entre rodillas (en puntos de %) a partir de la cual se avisa. */
export const AVISO_ASIMETRIA = 5;

// ---------------------------------------------------------------------------
// Lo que se guarda
// ---------------------------------------------------------------------------

export type Vista = "lateral" | "frontal";

/** Análisis guardado en test_atleta.analisis. */
export type AnalisisGuardado =
  | { version: 1; vista: "lateral"; modalidad: Modalidad; rangos: Record<Metrica, Rango>; resumen: ResumenLateral }
  | { version: 1; vista: "frontal"; resumen: ResumenFrontal };

const ESTADO_TEXTO: Record<Estado, string> = { bien: "", limite: " (en el límite)", fuera: " (fuera de rango)", info: "" };

/** Texto corto para la ficha y el historial de tests. */
export function textoResumen(a: AnalisisGuardado): string {
  if (a.vista === "frontal") {
    const r = a.resumen;
    const lado = (n: string, v: ResumenFrontal["izquierda"]) => (v ? `${n} ${v.recorrido} %` : `${n} sin datos`);
    return (
      `Video frontal. Recorrido lateral de rodillas: ${lado("izquierda", r.izquierda)}, ${lado("derecha", r.derecha)}.` +
      (r.diferencia !== null && r.diferencia >= AVISO_ASIMETRIA ? " Asimetría entre rodillas." : "")
    );
  }
  const r = a.resumen;
  const partes = METRICAS.flatMap((m) => {
    const v = r.metricas[m];
    return v ? [`${INFO_METRICA[m].nombre.toLowerCase()} ${Math.round(v.promedio)}°${ESTADO_TEXTO[v.estado]}`] : [];
  });
  return `Video lateral (${NOMBRE_MODALIDAD[a.modalidad]}). ${partes.join(", ")}.`;
}
