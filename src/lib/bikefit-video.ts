/**
 * Parte del análisis de bici que corre en el navegador: carga MediaPipe, recorre el video
 * cuadro por cuadro y dibuja el esqueleto con los ángulos. El video nunca sale del equipo.
 * Solo se importa desde componentes cliente.
 */
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { PUNTOS, angulo, inclinacion, type Cuadro, type Lado, type Punto, type Vista } from "@/lib/bikefit";

/** Modelo oficial de Google (se descarga una vez y el navegador lo guarda en caché). */
const MODELO =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task";

let detector: Promise<PoseLandmarker> | null = null;

/** Crea (una sola vez) el detector de pose, con GPU si se puede. */
export function obtenerDetector(): Promise<PoseLandmarker> {
  detector ??= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const archivos = await FilesetResolver.forVisionTasks("/mediapipe");
    const opciones = (delegate: "GPU" | "CPU") => ({
      baseOptions: { modelAssetPath: MODELO, delegate },
      runningMode: "VIDEO" as const,
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    try {
      return await PoseLandmarker.createFromOptions(archivos, opciones("GPU"));
    } catch {
      return await PoseLandmarker.createFromOptions(archivos, opciones("CPU"));
    }
  })();
  detector.catch(() => {
    detector = null;
  });
  return detector;
}

// En modo VIDEO, MediaPipe exige tiempos siempre crecientes, también entre análisis distintos.
let ultimoTiempo = 0;

function irA(video: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve) => {
    if (Math.abs(video.currentTime - t) < 1e-4) return resolve();
    video.addEventListener("seeked", () => resolve(), { once: true });
    video.currentTime = t;
  });
}

/**
 * Recorre el tramo [desde, hasta] del video a `fps` cuadros por segundo y detecta los puntos
 * del cuerpo en cada uno. Devuelve los puntos en píxeles del video.
 */
export async function procesarVideo(
  video: HTMLVideoElement,
  { desde, hasta, fps = 30 }: { desde: number; hasta: number; fps?: number },
  alAvanzar: (fraccion: number) => void,
  cancelado: () => boolean,
): Promise<Cuadro[]> {
  const det = await obtenerDetector();
  video.pause();
  const ancho = video.videoWidth, alto = video.videoHeight;
  const total = Math.max(1, Math.floor((hasta - desde) * fps) + 1);
  const cuadros: Cuadro[] = [];
  for (let i = 0; i < total; i++) {
    if (cancelado()) break;
    const t = Math.min(hasta, desde + i / fps);
    await irA(video, t);
    ultimoTiempo += 1000 / fps;
    const r = det.detectForVideo(video, ultimoTiempo);
    const lm = r.landmarks[0];
    cuadros.push({
      t,
      puntos: lm ? lm.map((p) => ({ x: p.x * ancho, y: p.y * alto, visible: p.visibility ?? 1 })) : null,
    });
    if (i % 5 === 0) alAvanzar(i / total);
  }
  alAvanzar(1);
  return cuadros;
}

/** Mensaje para el entrenador según por qué el navegador no pudo abrir o leer el video. */
export function mensajeErrorVideo(video: HTMLVideoElement): string {
  // 4 = formato no compatible; 2 o 3 = el archivo no se pudo leer o está dañado.
  if (video.error?.code === 4) {
    return "Este video no se puede abrir en el navegador. Si es de iPhone, graba con Ajustes → Cámara → Formatos → «Más compatible», o pásalo a MP4.";
  }
  return "No se pudo leer el video. Si está en Google Drive, OneDrive o un celular conectado, cópialo primero al computador (por ejemplo, al Escritorio) y vuelve a cargarlo.";
}

/** Detecta los puntos del cuerpo solo en el cuadro actual del video (para sugerir puntos). */
export async function detectarCuadro(video: HTMLVideoElement): Promise<Punto[] | null> {
  const det = await obtenerDetector();
  ultimoTiempo += 1000 / 30;
  const lm = det.detectForVideo(video, ultimoTiempo).landmarks[0];
  return lm ? lm.map((p) => ({ x: p.x * video.videoWidth, y: p.y * video.videoHeight, visible: p.visibility ?? 1 })) : null;
}

/** Índice del cuadro analizado más cercano al tiempo t (los cuadros están ordenados). */
export function cuadroMasCercano(cuadros: Cuadro[], t: number): number {
  let lo = 0, hi = cuadros.length - 1;
  if (hi < 0) return -1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cuadros[mid].t < t) lo = mid + 1;
    else hi = mid;
  }
  if (lo > 0 && Math.abs(cuadros[lo - 1].t - t) < Math.abs(cuadros[lo].t - t)) return lo - 1;
  return lo;
}

// ---------------------------------------------------------------------------
// Dibujo
// ---------------------------------------------------------------------------

export type Medicion = Punto[];

const COLOR = { linea: "#22d3ee", punto: "#f8fafc", texto: "#fde047", frontal: "#f472b6", medida: "#a3e635", talon: "#fb923c" };

export type Deporte = "bici" | "trote";

/** Articulaciones que se dibujan (y se pueden corregir) según el deporte y la vista. */
export function articulacionesVisibles(vista: Vista, lado: Lado, deporte: Deporte = "bici"): number[] {
  if (deporte === "trote" && vista === "lateral") {
    const i = PUNTOS[lado];
    return [i.hombro, i.codo, i.muneca, i.cadera, i.rodilla, i.tobillo, i.talon, i.pie];
  }
  if (vista === "lateral") {
    const i = PUNTOS[lado];
    return [i.hombro, i.codo, i.muneca, i.cadera, i.rodilla, i.tobillo, i.talon, i.pie];
  }
  return (["izquierda", "derecha"] as const).flatMap((l) => [PUNTOS[l].cadera, PUNTOS[l].rodilla, PUNTOS[l].tobillo]);
}

export function etiqueta(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, escala: number) {
  ctx.font = `bold ${Math.round(16 * escala)}px system-ui, sans-serif`;
  const w = ctx.measureText(texto).width;
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(x - 4 * escala, y - 16 * escala, w + 8 * escala, 21 * escala);
  ctx.fillStyle = COLOR.texto;
  ctx.fillText(texto, x, y);
}

/**
 * Arcos del ángulo en el vértice b: el interno (entre los dos segmentos, el menor) lleno y el
 * externo (el resto de la vuelta) punteado, cada uno con su valor.
 */
export function dibujarArcos(
  ctx: CanvasRenderingContext2D,
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
  escala: number,
  decimales: 0 | 1 = 1,
) {
  const aa = Math.atan2(a.y - b.y, a.x - b.x), ac = Math.atan2(c.y - b.y, c.x - b.x);
  let dif = ac - aa;
  while (dif <= -Math.PI) dif += 2 * Math.PI;
  while (dif > Math.PI) dif -= 2 * Math.PI;
  const interno = Math.abs(dif);
  const radio = Math.max(18 * escala, Math.min(Math.hypot(a.x - b.x, a.y - b.y), Math.hypot(c.x - b.x, c.y - b.y)) * 0.35);
  const antihorario = dif < 0;
  // Interno: de a hacia c por el camino corto.
  ctx.fillStyle = "rgba(250,204,21,0.25)";
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 3 * escala;
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.arc(b.x, b.y, radio, aa, ac, antihorario);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x, b.y, radio, aa, ac, antihorario);
  ctx.stroke();
  // Externo: el camino largo, punteado y un poco más afuera.
  ctx.strokeStyle = "#f472b6";
  ctx.lineWidth = 2 * escala;
  ctx.setLineDash([6 * escala, 6 * escala]);
  ctx.beginPath();
  ctx.arc(b.x, b.y, radio * 1.25, aa, ac, !antihorario);
  ctx.stroke();
  ctx.setLineDash([]);
  // Etiquetas sobre la bisectriz de cada arco.
  const medio = aa + dif / 2;
  const f = 10 ** decimales;
  const gi = Math.round(((interno * 180) / Math.PI) * f) / f;
  const r1 = radio + 22 * escala, r2 = radio * 1.25 + 26 * escala;
  etiqueta(ctx, `${gi}°`, b.x + Math.cos(medio) * r1 - 18 * escala, b.y + Math.sin(medio) * r1, escala);
  etiqueta(ctx, `${Math.round((360 - gi) * f) / f}°`, b.x - Math.cos(medio) * r2 - 22 * escala, b.y - Math.sin(medio) * r2, escala);
}

/**
 * Dibuja sobre el contexto (del tamaño del video) el esqueleto del cuadro, los ángulos,
 * el recorrido de las rodillas (frontal), la trayectoria del talón (trote lateral) y la medición manual.
 */
export function dibujar(
  ctx: CanvasRenderingContext2D,
  { cuadro, vista, lado, recorrido, talon, medicion, deporte = "bici" }: {
    cuadro: Cuadro | null;
    vista: Vista;
    lado: Lado;
    recorrido?: Cuadro[];
    /** Cuadros de la trayectoria del talón (la última zancada hasta el cuadro actual), en orden. */
    talon?: Cuadro[];
    medicion?: Medicion;
    deporte?: Deporte;
  },
) {
  const escala = Math.max(1, ctx.canvas.width / 1280);
  ctx.lineCap = "round";

  if (deporte === "bici" && vista === "frontal" && recorrido) {
    for (const l of ["izquierda", "derecha"] as const) {
      ctx.strokeStyle = COLOR.frontal;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 2 * escala;
      ctx.beginPath();
      let primero = true;
      for (const c of recorrido) {
        const p = c.puntos?.[PUNTOS[l].rodilla];
        if (!p || p.visible < 0.5) continue;
        if (primero) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
        primero = false;
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Trayectoria del talón: más tenue al principio, más fuerte cerca del cuadro actual.
  if (talon && talon.length > 1) {
    const k = PUNTOS[lado].talon;
    ctx.strokeStyle = COLOR.talon;
    ctx.lineWidth = 3 * escala;
    for (let j = 1; j < talon.length; j++) {
      const p = talon[j - 1].puntos?.[k], q = talon[j].puntos?.[k];
      if (!p || !q || p.visible < 0.5 || q.visible < 0.5) continue;
      ctx.globalAlpha = 0.2 + (0.8 * j) / (talon.length - 1);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const pts = cuadro?.puntos;
  if (pts) {
    const seg = (a: number, b: number, color = COLOR.linea, dash: number[] = []) => {
      const p = pts[a], q = pts[b];
      if (!p || !q) return;
      ctx.setLineDash(dash.map((d) => d * escala));
      ctx.strokeStyle = color;
      ctx.lineWidth = 4 * escala;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
      ctx.setLineDash([]);
    };

    if (deporte === "trote" && vista === "lateral") {
      const i = PUNTOS[lado];
      seg(i.hombro, i.codo); seg(i.codo, i.muneca);
      seg(i.hombro, i.cadera); seg(i.cadera, i.rodilla); seg(i.rodilla, i.tobillo); seg(i.tobillo, i.talon); seg(i.talon, i.pie); seg(i.tobillo, i.pie);
      const p = (k: keyof typeof i) => pts[i[k]];
      const d = 14 * escala;
      // Vertical por la rodilla, para ver la inclinación de la tibia.
      ctx.setLineDash([6 * escala, 6 * escala]);
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 2 * escala;
      ctx.beginPath();
      ctx.moveTo(p("rodilla").x, p("rodilla").y);
      ctx.lineTo(p("rodilla").x, p("tobillo").y);
      ctx.stroke();
      ctx.setLineDash([]);
      // Rodilla y cadera: ángulo interno (lleno) y externo (punteado). La flexión de la tabla es 180° − interno.
      dibujarArcos(ctx, p("cadera"), p("rodilla"), p("tobillo"), escala, 0);
      dibujarArcos(ctx, p("hombro"), p("cadera"), p("rodilla"), escala, 0);
      etiqueta(ctx, `codo ${Math.round(angulo(p("hombro"), p("codo"), p("muneca")))}°`, p("codo").x + d, p("codo").y, escala);
      const tibia = (Math.atan2(Math.abs(p("tobillo").x - p("rodilla").x), p("tobillo").y - p("rodilla").y) * 180) / Math.PI;
      etiqueta(ctx, `tibia ${Math.round(tibia)}°`, p("tobillo").x + d, p("tobillo").y - 3 * d, escala);
    } else if (deporte === "trote") {
      const L = PUNTOS.izquierda, R = PUNTOS.derecha;
      for (const l of [L, R]) { seg(l.cadera, l.rodilla); seg(l.rodilla, l.tobillo); }
      seg(L.cadera, R.cadera, COLOR.frontal);
      // Eje central del cuerpo: vertical por el punto medio de las caderas.
      const medio = (pts[L.cadera].x + pts[R.cadera].x) / 2;
      ctx.setLineDash([8 * escala, 8 * escala]);
      ctx.strokeStyle = COLOR.texto;
      ctx.lineWidth = 2 * escala;
      ctx.beginPath();
      ctx.moveTo(medio, Math.min(pts[L.cadera].y, pts[R.cadera].y) - 40 * escala);
      ctx.lineTo(medio, Math.max(pts[L.tobillo].y, pts[R.tobillo].y) + 30 * escala);
      ctx.stroke();
      ctx.setLineDash([]);
      const inc = (Math.atan2(pts[R.cadera].y - pts[L.cadera].y, Math.abs(pts[L.cadera].x - pts[R.cadera].x)) * 180) / Math.PI;
      etiqueta(ctx, `pelvis ${Math.abs(Math.round(inc))}°`, Math.max(pts[L.cadera].x, pts[R.cadera].x) + 14 * escala, (pts[L.cadera].y + pts[R.cadera].y) / 2, escala);
    } else if (vista === "lateral") {
      const i = PUNTOS[lado];
      seg(i.muneca, i.codo); seg(i.codo, i.hombro); seg(i.hombro, i.cadera);
      seg(i.cadera, i.rodilla); seg(i.rodilla, i.tobillo); seg(i.tobillo, i.talon); seg(i.talon, i.pie); seg(i.tobillo, i.pie);
      const p = (k: keyof typeof i) => pts[i[k]];
      const d = 14 * escala;
      etiqueta(ctx, `${Math.round(180 - angulo(p("cadera"), p("rodilla"), p("tobillo")))}°`, p("rodilla").x + d, p("rodilla").y, escala);
      etiqueta(ctx, `${Math.round(angulo(p("hombro"), p("cadera"), p("rodilla")))}°`, p("cadera").x + d, p("cadera").y + 2 * d, escala);
      etiqueta(ctx, `${Math.round(angulo(p("codo"), p("hombro"), p("cadera")))}°`, p("hombro").x + d, p("hombro").y - d, escala);
      etiqueta(ctx, `tronco ${Math.round(inclinacion(p("cadera"), p("hombro")))}°`, p("cadera").x - 9 * d, p("cadera").y - d, escala);
      etiqueta(ctx, `${Math.round(angulo(p("rodilla"), p("tobillo"), p("pie")))}°`, p("tobillo").x + d, p("tobillo").y + d, escala);
    } else {
      for (const l of ["izquierda", "derecha"] as const) {
        const i = PUNTOS[l];
        seg(i.cadera, i.tobillo, "rgba(255,255,255,0.6)", [8, 8]);
        seg(i.cadera, i.rodilla);
        seg(i.rodilla, i.tobillo);
      }
      seg(PUNTOS.izquierda.cadera, PUNTOS.derecha.cadera);
    }

    for (const idx of articulacionesVisibles(vista, lado, deporte)) {
      const p = pts[idx];
      if (!p) continue;
      ctx.fillStyle = p.visible >= 0.5 ? COLOR.punto : "#f87171";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2 * escala;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6 * escala, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  if (medicion?.length) {
    ctx.strokeStyle = COLOR.medida;
    ctx.fillStyle = COLOR.medida;
    ctx.lineWidth = 3 * escala;
    ctx.beginPath();
    medicion.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
    for (const p of medicion) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5 * escala, 0, Math.PI * 2);
      ctx.fill();
    }
    if (medicion.length === 3) {
      const [a, b, c] = medicion;
      dibujarArcos(ctx, a, b, c, escala, 1);
    }
  }
}

/** Foto fija: el cuadro actual del video con el dibujo encima, en JPEG (máx. 1280 px de ancho). */
export async function capturarFoto(
  video: HTMLVideoElement,
  dibujo: (ctx: CanvasRenderingContext2D) => void,
  titulo: string,
): Promise<Blob> {
  const factor = Math.min(1, 1280 / video.videoWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * factor);
  canvas.height = Math.round(video.videoHeight * factor);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(factor, factor);
  dibujo(ctx);
  ctx.restore();
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(0, 0, ctx.measureText(titulo).width + 20, 30);
  ctx.fillStyle = "#fff";
  ctx.fillText(titulo, 10, 21);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo crear la foto."))), "image/jpeg", 0.85),
  );
}
