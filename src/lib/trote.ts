/**
 * Análisis de la técnica de carrera (trote) a partir de los puntos del cuerpo en un video.
 * Funciones puras, con pruebas en trote.test.ts. Sirve en cinta y en la calle (cámara quieta).
 *
 * Vista lateral (pierna más cercana a la cámara):
 * - El contacto se detecta cuando el pie (talón o punta, el más bajo) llega a la línea del piso.
 * - Rodilla: flexión (0° = estirada). Tibia: inclinación respecto a la vertical, positiva si el
 *   tobillo queda por delante de la rodilla. Pisada: ángulo del pie al contacto, positivo si la
 *   punta va arriba (talón). Sobrezancada: talón por delante de la cadera, en % del largo de la pierna.
 *
 * Vista frontal (de frente o de espalda; las dos piernas):
 * - Alineación del aterrizaje: dónde cae el tobillo respecto al eje central del cuerpo (punto medio
 *   entre las caderas), en % del ancho de cadera: 0 % = sobre el eje, 50 % = debajo de su propia
 *   cadera, negativo = cruza el eje.
 * - Caída de cadera: cuánto baja la cadera del lado contrario durante el apoyo, en grados, respecto
 *   a la inclinación media de la pelvis en el video (así no influye si la cámara está torcida).
 */
import { PUNTOS, angulo, estadoDe, ladoVisible, resultado, type Cuadro, type Lado, type Punto, type Rango, type ResultadoMetrica } from "@/lib/bikefit";

export const METRICAS_TROTE = [
  "cadencia",
  "rodilla_contacto",
  "tibia_contacto",
  "rodilla_apoyo",
  "pisada",
  "sobrezancada",
  "cadera_despegue",
  "codo",
  "tiempo_contacto",
] as const;
export type MetricaTrote = (typeof METRICAS_TROTE)[number];

export const INFO_METRICA_TROTE: Record<MetricaTrote, { nombre: string; unidad: string; ayuda: string }> = {
  cadencia: { nombre: "Cadencia", unidad: "pasos/min", ayuda: "Pasos por minuto (las dos piernas)." },
  rodilla_contacto: { nombre: "Rodilla al contacto", unidad: "°", ayuda: "Flexión de rodilla cuando el pie toca el piso." },
  tibia_contacto: { nombre: "Tibia al contacto", unidad: "°", ayuda: "Inclinación de la tibia respecto a la vertical al contacto; positiva = tobillo por delante de la rodilla." },
  rodilla_apoyo: { nombre: "Rodilla en apoyo", unidad: "°", ayuda: "Flexión máxima de rodilla durante el apoyo." },
  pisada: { nombre: "Ángulo del pie", unidad: "°", ayuda: "Ángulo del pie al contacto: más de 8° = talón, entre −1,6° y 8° = medio pie, menos de −1,6° = antepié." },
  sobrezancada: { nombre: "Sobrezancada", unidad: "%", ayuda: "Distancia del talón por delante de la cadera al contacto, en % del largo de la pierna." },
  cadera_despegue: { nombre: "Cadera al despegue", unidad: "°", ayuda: "Cuánto queda el muslo detrás de la vertical cuando el pie despega." },
  codo: { nombre: "Ángulo de codo", unidad: "°", ayuda: "Ángulo entre brazo y antebrazo durante la carrera (90° = codo en ángulo recto)." },
  tiempo_contacto: { nombre: "Tiempo de contacto", unidad: "ms", ayuda: "Duración del apoyo. Necesita video de 120 cuadros por segundo para ser preciso." },
};

export type RangosTrote = Record<MetricaTrote, Rango>;

/** Rangos de partida (revisados con el entrenador el 16 dic 2026). El tronco lo revisa él a mano. */
export const RANGOS_TROTE_INICIALES: RangosTrote = {
  cadencia: { min: 175, max: 185 },
  rodilla_contacto: { min: 15, max: 25 },
  tibia_contacto: { min: 0, max: 6 },
  rodilla_apoyo: { min: 38, max: 48 },
  pisada: null,
  sobrezancada: null,
  cadera_despegue: null,
  codo: null,
  tiempo_contacto: null,
};

/** Diferencias entre piernas a partir de las cuales se avisa (vista frontal). */
export const AVISO_CAIDA = 3; // grados (diferencia mínima detectable en 2D ≈ 2,7°)
export const AVISO_ALINEACION = 15; // puntos de %

const VISIBLE_MIN = 0.5;
const deg = (rad: number) => (rad * 180) / Math.PI;
const redondear = (v: number) => Math.round(v * 10) / 10;

function mediana(v: number[]): number {
  const s = v.filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return NaN;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function percentil(v: number[], p: number): number {
  const s = v.filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return NaN;
  return s[Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))))];
}

const dist = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.y - b.y);
const visibles = (...p: (Punto | undefined)[]) => p.every((x) => x && x.visible >= VISIBLE_MIN);

// ---------------------------------------------------------------------------
// Apoyos
// ---------------------------------------------------------------------------

/** Un apoyo: índices de cuadro del primer y último cuadro con el pie en el piso. */
export type Apoyo = { inicio: number; fin: number };

/**
 * Agrupa en apoyos los cuadros marcados como "en el piso" (se toleran huecos de un cuadro).
 * Descarta los apoyos cortados por el inicio o el final del tramo, y los de un solo cuadro.
 */
export function agruparApoyos(enPiso: boolean[]): Apoyo[] {
  const apoyos: Apoyo[] = [];
  let inicio = -1, ultimo = -1;
  for (let i = 0; i < enPiso.length; i++) {
    if (!enPiso[i]) continue;
    if (inicio >= 0 && i - ultimo <= 2) {
      ultimo = i;
      continue;
    }
    if (inicio >= 0) apoyos.push({ inicio, fin: ultimo });
    inicio = i;
    ultimo = i;
  }
  if (inicio >= 0) apoyos.push({ inicio, fin: ultimo });
  return apoyos.filter((a) => a.fin > a.inicio && a.inicio > 0 && a.fin < enPiso.length - 1);
}

// ---------------------------------------------------------------------------
// Vista lateral
// ---------------------------------------------------------------------------

export type TipoPisada = "talon" | "medio" | "antepie";
export const NOMBRE_PISADA: Record<TipoPisada, string> = { talon: "Talón", medio: "Medio pie", antepie: "Antepié" };

export function tipoDePisada(anguloPie: number): TipoPisada {
  if (anguloPie > 8) return "talon";
  if (anguloPie < -1.6) return "antepie";
  return "medio";
}

export type ResumenTroteLateral = {
  lado: Lado;
  contactos: number;
  metricas: Partial<Record<MetricaTrote, ResultadoMetrica>>;
  pisadas: Record<TipoPisada, number>;
  /**
   * Tiempos (s) de un apoyo típico: contacto, apoyo medio (cadera sobre el tobillo), despegue y
   * el cuadro de flexión máxima de la rodilla (con su valor).
   */
  ejemplo: { contacto: number; apoyo: number; despegue: number; flexion?: { t: number; grados: number } } | null;
};

export function resumirTroteLateral(cuadros: Cuadro[], rangos: RangosTrote, lado: Lado = ladoVisible(cuadros)): ResumenTroteLateral {
  const i = PUNTOS[lado];
  const pts = (c: Cuadro) => c.puntos;

  // Dirección de carrera: hacia donde apunta el pie (punta delante del talón).
  const direccion = Math.sign(
    mediana(cuadros.map((c) => (visibles(pts(c)?.[i.talon], pts(c)?.[i.pie]) ? pts(c)![i.pie].x - pts(c)![i.talon].x : NaN))) || 1,
  );

  const largoPierna = mediana(
    cuadros.map((c) => {
      const p = pts(c);
      return p && visibles(p[i.cadera], p[i.rodilla], p[i.tobillo]) ? dist(p[i.cadera], p[i.rodilla]) + dist(p[i.rodilla], p[i.tobillo]) : NaN;
    }),
  );
  // Altura del pie: el más bajo entre talón y punta (y crece hacia abajo).
  const pie = cuadros.map((c) => {
    const p = pts(c);
    return p && visibles(p[i.talon], p[i.pie]) ? Math.max(p[i.talon].y, p[i.pie].y) : NaN;
  });
  const piso = percentil(pie, 95);
  const tolerancia = 0.04 * (Number.isFinite(largoPierna) ? largoPierna : 0);
  const apoyos = Number.isFinite(piso) && tolerancia > 0 ? agruparApoyos(pie.map((y) => Number.isFinite(y) && y >= piso - tolerancia)) : [];

  const flexion = (p: Punto[]) => (visibles(p[i.cadera], p[i.rodilla], p[i.tobillo]) ? 180 - angulo(p[i.cadera], p[i.rodilla], p[i.tobillo]) : NaN);
  const valores: Record<Exclude<MetricaTrote, "cadencia">, number[]> = {
    rodilla_contacto: [], tibia_contacto: [], rodilla_apoyo: [], pisada: [], sobrezancada: [], cadera_despegue: [], codo: [], tiempo_contacto: [],
  };
  // Codo: en todos los cuadros, del brazo del lado de la cámara.
  for (const c of cuadros) {
    const p = pts(c);
    if (p && visibles(p[i.hombro], p[i.codo], p[i.muneca])) valores.codo.push(angulo(p[i.hombro], p[i.codo], p[i.muneca]));
  }
  const pisadas: Record<TipoPisada, number> = { talon: 0, medio: 0, antepie: 0 };
  const paso = cuadros.length > 1 ? (cuadros.at(-1)!.t - cuadros[0].t) / (cuadros.length - 1) : 0;
  const apoyosMedios: number[] = [];
  const flexionesMax: { k: number; grados: number }[] = [];

  for (const a of apoyos) {
    const ic = pts(cuadros[a.inicio]);
    if (ic) {
      valores.rodilla_contacto.push(flexion(ic));
      if (visibles(ic[i.rodilla], ic[i.tobillo])) {
        valores.tibia_contacto.push(deg(Math.atan2(direccion * (ic[i.tobillo].x - ic[i.rodilla].x), ic[i.tobillo].y - ic[i.rodilla].y)));
      }
      if (visibles(ic[i.talon], ic[i.pie])) {
        const ang = deg(Math.atan2(ic[i.talon].y - ic[i.pie].y, direccion * (ic[i.pie].x - ic[i.talon].x)));
        valores.pisada.push(ang);
        pisadas[tipoDePisada(ang)]++;
      }
      if (visibles(ic[i.talon], ic[i.cadera]) && largoPierna > 0) {
        valores.sobrezancada.push((100 * direccion * (ic[i.talon].x - ic[i.cadera].x)) / largoPierna);
      }
    }
    // Rodilla en apoyo: la flexión máxima. Apoyo medio (para ver en el video): el cuadro en que la
    // cadera pasa por encima del tobillo; si no se ve, el de flexión máxima.
    let maxFlex = NaN, iMax = a.inicio, iMedio = -1, menor = Infinity;
    for (let k = a.inicio; k <= a.fin; k++) {
      const p = pts(cuadros[k]);
      const f = p ? flexion(p) : NaN;
      if (Number.isFinite(f) && !(f <= maxFlex)) { maxFlex = f; iMax = k; }
      if (p && visibles(p[i.cadera], p[i.tobillo])) {
        const d = Math.abs(p[i.tobillo].x - p[i.cadera].x);
        if (d < menor) { menor = d; iMedio = k; }
      }
    }
    valores.rodilla_apoyo.push(maxFlex);
    apoyosMedios.push(iMedio >= 0 ? iMedio : iMax);
    flexionesMax.push({ k: iMax, grados: maxFlex });
    const to = pts(cuadros[a.fin]);
    if (to && visibles(to[i.cadera], to[i.rodilla])) {
      valores.cadera_despegue.push(deg(Math.atan2(-direccion * (to[i.rodilla].x - to[i.cadera].x), to[i.rodilla].y - to[i.cadera].y)));
    }
    valores.tiempo_contacto.push((cuadros[a.fin].t - cuadros[a.inicio].t + paso) * 1000);
  }

  // Cadencia: apoyos de una pierna × 2.
  const tInicios = apoyos.map((a) => cuadros[a.inicio].t);
  const cadencia = tInicios.length >= 2 ? (2 * (tInicios.length - 1) * 60) / (tInicios.at(-1)! - tInicios[0]) : NaN;

  const metricas: ResumenTroteLateral["metricas"] = {};
  if (Number.isFinite(cadencia)) {
    metricas.cadencia = { promedio: Math.round(cadencia), min: Math.round(cadencia), max: Math.round(cadencia), muestras: tInicios.length, estado: estadoDe(cadencia, rangos.cadencia) };
  }
  for (const m of Object.keys(valores) as (keyof typeof valores)[]) {
    const r = resultado(valores[m], rangos[m]);
    if (r) metricas[m] = m === "tiempo_contacto" ? { ...r, promedio: Math.round(r.promedio), min: Math.round(r.min), max: Math.round(r.max) } : r;
  }

  // Apoyo típico: el de rodilla al contacto más cercana a la mediana.
  let ejemplo: ResumenTroteLateral["ejemplo"] = null;
  if (apoyos.length) {
    const med = mediana(valores.rodilla_contacto);
    let mejor = 0;
    apoyos.forEach((a, k) => {
      const f = pts(cuadros[a.inicio]) ? flexion(pts(cuadros[a.inicio])!) : NaN;
      const fm = pts(cuadros[apoyos[mejor].inicio]) ? flexion(pts(cuadros[apoyos[mejor].inicio])!) : NaN;
      if (Math.abs(f - med) < Math.abs(fm - med) || !Number.isFinite(fm)) mejor = k;
    });
    const a = apoyos[mejor];
    const fm = flexionesMax[mejor];
    ejemplo = {
      contacto: cuadros[a.inicio].t,
      apoyo: cuadros[apoyosMedios[mejor]].t,
      despegue: cuadros[a.fin].t,
      ...(Number.isFinite(fm.grados) ? { flexion: { t: cuadros[fm.k].t, grados: Math.round(fm.grados) } } : {}),
    };
  }

  return { lado, contactos: apoyos.length, metricas, pisadas, ejemplo };
}

// ---------------------------------------------------------------------------
// Vista frontal
// ---------------------------------------------------------------------------

export type LadoFrontalTrote = { apoyos: number; alineacion: number; cruces: number; caida: number | null };
export type ResumenTroteFrontal = {
  izquierda: LadoFrontalTrote | null;
  derecha: LadoFrontalTrote | null;
  difCaida: number | null;
  difAlineacion: number | null;
  /** Tiempo (s) de un apoyo de cada pierna, para revisar en el video. */
  ejemplo: Partial<Record<Lado, number>>;
};

export function resumirTroteFrontal(cuadros: Cuadro[]): ResumenTroteFrontal {
  const L = PUNTOS.izquierda, R = PUNTOS.derecha;
  const pelvisOk = (p: Punto[] | null): p is Punto[] => !!p && visibles(p[L.cadera], p[R.cadera]) && Math.abs(p[L.cadera].x - p[R.cadera].x) > 1;
  // Inclinación de la pelvis: positiva si la cadera derecha está más abajo que la izquierda.
  const inclinacionPelvis = (p: Punto[]) => deg(Math.atan2(p[R.cadera].y - p[L.cadera].y, Math.abs(p[L.cadera].x - p[R.cadera].x)));
  const base = mediana(cuadros.map((c) => (pelvisOk(c.puntos) ? inclinacionPelvis(c.puntos) : NaN)));
  const paso = cuadros.length > 1 ? (cuadros.at(-1)!.t - cuadros[0].t) / (cuadros.length - 1) : 1 / 30;

  const res = { ejemplo: {} } as ResumenTroteFrontal;
  for (const lado of ["izquierda", "derecha"] as const) {
    const i = PUNTOS[lado];
    const otro = lado === "izquierda" ? R : L;
    // Cuánto está el tobillo por debajo de la cadera: máximo en el apoyo. Se divide por el largo
    // de la pierna (mediana de ±0,5 s) para que no influya que el atleta se acerque a la cámara;
    // no por el largo del mismo cuadro, que se acorta en la proyección cuando la pierna se dobla.
    const largos = cuadros.map((c) => {
      const p = c.puntos;
      return p && visibles(p[i.cadera], p[i.rodilla], p[i.tobillo]) ? dist(p[i.cadera], p[i.rodilla]) + dist(p[i.rodilla], p[i.tobillo]) : NaN;
    });
    const medioSegundo = Math.max(1, Math.round(0.5 / Math.max(1e-3, paso)));
    const bajada = cuadros.map((c, k) => {
      const p = c.puntos;
      if (!p || !visibles(p[i.cadera], p[i.tobillo])) return NaN;
      const largo = mediana(largos.slice(Math.max(0, k - medioSegundo), k + medioSegundo + 1));
      return largo > 0 ? (p[i.tobillo].y - p[i.cadera].y) / largo : NaN;
    });
    const bajo = percentil(bajada, 5), alto = percentil(bajada, 95);
    const umbral = bajo + 0.85 * (alto - bajo);
    const apoyos = Number.isFinite(umbral) && alto - bajo > 0.02 ? agruparApoyos(bajada.map((b) => Number.isFinite(b) && b >= umbral)) : [];

    const alineaciones: number[] = [], caidas: number[] = [];
    let cruces = 0;
    for (const a of apoyos) {
      const p = cuadros[a.inicio].puntos;
      if (pelvisOk(p) && visibles(p[i.tobillo])) {
        const medio = (p[L.cadera].x + p[R.cadera].x) / 2;
        const ancho = Math.abs(p[L.cadera].x - p[R.cadera].x);
        const haciaSuLado = Math.sign(p[i.cadera].x - medio);
        const al = (100 * haciaSuLado * (p[i.tobillo].x - medio)) / ancho;
        alineaciones.push(al);
        if (al < 0) cruces++;
      }
      let maxCaida = NaN;
      for (let k = a.inicio; k <= a.fin; k++) {
        const q = cuadros[k].puntos;
        if (!pelvisOk(q) || !Number.isFinite(base)) continue;
        // Durante el apoyo de esta pierna, la cadera contraria (otro) baja.
        const inc = inclinacionPelvis(q);
        const caida = otro === R ? inc - base : base - inc;
        if (!(caida <= maxCaida)) maxCaida = caida;
      }
      if (Number.isFinite(maxCaida)) caidas.push(maxCaida);
    }
    const prom = (v: number[]) => (v.length ? redondear(v.reduce((s, x) => s + x, 0) / v.length) : NaN);
    res[lado] = apoyos.length && alineaciones.length
      ? { apoyos: apoyos.length, alineacion: prom(alineaciones), cruces, caida: caidas.length ? prom(caidas) : null }
      : null;
    if (apoyos.length) res.ejemplo[lado] = cuadros[apoyos[Math.floor(apoyos.length / 2)].inicio].t;
  }
  const izq = res.izquierda, der = res.derecha;
  res.difCaida = izq && der && izq.caida !== null && der.caida !== null ? redondear(Math.abs(izq.caida - der.caida)) : null;
  res.difAlineacion = izq && der ? redondear(Math.abs(izq.alineacion - der.alineacion)) : null;
  return res;
}

// ---------------------------------------------------------------------------
// Lo que se guarda
// ---------------------------------------------------------------------------

/** Análisis guardado en test_atleta.analisis (tipo tecnico_trote). */
export type AnalisisTrote =
  | { version: 1; deporte: "trote"; vista: "lateral"; rangos: RangosTrote; resumen: ResumenTroteLateral }
  | { version: 1; deporte: "trote"; vista: "frontal"; resumen: ResumenTroteFrontal };

const ESTADO_TEXTO = { bien: "", limite: " (en el límite)", fuera: " (fuera de rango)", info: "" } as const;

/** Texto corto para la ficha y el historial de tests. */
export function textoResumenTrote(a: AnalisisTrote): string {
  if (a.vista === "frontal") {
    const lado = (n: string, v: LadoFrontalTrote | null) =>
      v ? `${n}: aterriza a ${Math.round(v.alineacion)} % del eje${v.cruces ? ` (cruza ${v.cruces}×)` : ""}${v.caida !== null ? `, cadera contraria baja ${v.caida}°` : ""}` : `${n}: sin datos`;
    return `Video frontal. ${lado("Pie izquierdo", a.resumen.izquierda)}. ${lado("Pie derecho", a.resumen.derecha)}.`;
  }
  const r = a.resumen;
  const partes = METRICAS_TROTE.flatMap((m) => {
    const v = r.metricas[m];
    if (!v || INFO_METRICA_TROTE[m].unidad !== "°" && m !== "cadencia") return [];
    const u = m === "cadencia" ? " pasos/min" : "°";
    return [`${INFO_METRICA_TROTE[m].nombre.toLowerCase()} ${Math.round(v.promedio)}${u}${ESTADO_TEXTO[v.estado]}`];
  });
  const total = r.pisadas.talon + r.pisadas.medio + r.pisadas.antepie;
  const pisada = total
    ? ` Pisada: ${(Object.keys(r.pisadas) as TipoPisada[]).filter((k) => r.pisadas[k]).map((k) => `${NOMBRE_PISADA[k].toLowerCase()} ${Math.round((100 * r.pisadas[k]) / total)} %`).join(", ")}.`
    : "";
  return `Video lateral. ${partes.join(", ")}.${pisada}`;
}
