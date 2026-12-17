/**
 * Dibujo del gráfico de cuadrantes en un lienzo (canvas): lo que se ve es lo mismo que se
 * guarda como PNG. Fondo blanco siempre, para que la imagen se lea igual en cualquier lado.
 */
import { CUADRANTES, INFO_CUADRANTE, type PuntoCuadrante, type ResultadoCuadrantes } from "@/lib/cuadrantes";

export const ANCHO_GRAFICO = 1200;
export const ALTO_GRAFICO = 900;

const COLOR = {
  fondo: "#ffffff",
  texto: "#191919",
  textoSuave: "#666666",
  rejilla: "#ececec",
  eje: "#bdbdbd",
  punto: "#257de0",
  ftp: "#f47230",
  cruce: "#666666",
  aviso: "#9a3412",
  avisoFondo: "#fff4e5",
};

export type OpcionesGrafico = {
  resultado: ResultadoCuadrantes;
  ftp: number;
  titulo: string;
  subtitulo: string;
  aviso?: string | null;
};

/** Valor "redondo" para las marcas del eje (1, 2, 2.5, 5 × 10^n). */
function paso(rango: number, marcas: number): number {
  const bruto = rango / marcas;
  const base = 10 ** Math.floor(Math.log10(bruto));
  return [1, 2, 2.5, 5, 10].map((m) => m * base).find((p) => p >= bruto) ?? bruto;
}

function percentil(valores: number[], p: number): number {
  if (!valores.length) return 0;
  const orden = [...valores].sort((a, b) => a - b);
  return orden[Math.min(orden.length - 1, Math.floor(p * orden.length))];
}

/** Límites de los ejes: el cruce queda dentro y los puntos extremos (0.5 %) no aplastan el resto. */
export function limitesGrafico(puntos: PuntoCuadrante[], cruce: { aepf: number; cpv: number }) {
  const xMax = Math.max(cruce.cpv * 1.8, percentil(puntos.map((p) => p.cpv), 0.995) * 1.05);
  const yMax = Math.max(cruce.aepf * 2.2, percentil(puntos.map((p) => p.aepf), 0.995) * 1.05);
  return { xMax, yMax };
}

const formatoNumero = (v: number, decimales: number) => v.toFixed(decimales).replace(".", ",");

export function dibujarCuadrantes(canvas: HTMLCanvasElement, { resultado, ftp, titulo, subtitulo, aviso }: OpcionesGrafico) {
  canvas.width = ANCHO_GRAFICO;
  canvas.height = ALTO_GRAFICO;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { cruce, puntos, porcentajes } = resultado;
  const fuente = (peso: number, tam: number) => `${peso} ${tam}px system-ui, -apple-system, "Segoe UI", sans-serif`;

  ctx.fillStyle = COLOR.fondo;
  ctx.fillRect(0, 0, ANCHO_GRAFICO, ALTO_GRAFICO);

  // Encabezado
  ctx.fillStyle = COLOR.texto;
  ctx.font = fuente(600, 30);
  ctx.textBaseline = "top";
  ctx.fillText(titulo, 40, 28);
  ctx.fillStyle = COLOR.textoSuave;
  ctx.font = fuente(400, 20);
  ctx.fillText(subtitulo, 40, 68);

  let arriba = 110;
  if (aviso) {
    ctx.fillStyle = COLOR.avisoFondo;
    ctx.fillRect(40, arriba, ANCHO_GRAFICO - 80, 40);
    ctx.fillStyle = COLOR.aviso;
    ctx.font = fuente(600, 18);
    ctx.textBaseline = "middle";
    ctx.fillText(aviso, 56, arriba + 20, ANCHO_GRAFICO - 112);
    arriba += 56;
  }

  // Área del gráfico
  const area = { x: 110, y: arriba + 10, w: ANCHO_GRAFICO - 150, h: ALTO_GRAFICO - arriba - 100 };
  const { xMax, yMax } = limitesGrafico(puntos, cruce);
  const X = (v: number) => area.x + (v / xMax) * area.w;
  const Y = (f: number) => area.y + area.h - (f / yMax) * area.h;

  // Rejilla y ejes
  ctx.lineWidth = 1;
  ctx.font = fuente(400, 16);
  ctx.fillStyle = COLOR.textoSuave;
  const px = paso(xMax, 8), py = paso(yMax, 7);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let v = 0; v <= xMax + 1e-9; v += px) {
    ctx.strokeStyle = COLOR.rejilla;
    ctx.beginPath();
    ctx.moveTo(X(v), area.y);
    ctx.lineTo(X(v), area.y + area.h);
    ctx.stroke();
    ctx.fillText(formatoNumero(v, px < 1 ? 1 : 0), X(v), area.y + area.h + 8);
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let f = 0; f <= yMax + 1e-9; f += py) {
    ctx.strokeStyle = COLOR.rejilla;
    ctx.beginPath();
    ctx.moveTo(area.x, Y(f));
    ctx.lineTo(area.x + area.w, Y(f));
    ctx.stroke();
    ctx.fillText(formatoNumero(f, 0), area.x - 10, Y(f));
  }
  ctx.strokeStyle = COLOR.eje;
  ctx.strokeRect(area.x, area.y, area.w, area.h);

  ctx.fillStyle = COLOR.texto;
  ctx.font = fuente(500, 18);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("CPV: velocidad circunferencial del pedal (m/s)", area.x + area.w / 2, area.y + area.h + 36);
  ctx.save();
  ctx.translate(36, area.y + area.h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textBaseline = "middle";
  ctx.fillText("AEPF: fuerza efectiva media en el pedal (N)", 0, 0);
  ctx.restore();

  // Puntos (uno por segundo pedaleando)
  ctx.save();
  ctx.beginPath();
  ctx.rect(area.x, area.y, area.w, area.h);
  ctx.clip();
  ctx.fillStyle = COLOR.punto;
  ctx.globalAlpha = puntos.length > 3000 ? 0.25 : puntos.length > 800 ? 0.4 : 0.6;
  for (const p of puntos) ctx.fillRect(X(p.cpv) - 2, Y(p.aepf) - 2, 4, 4);
  ctx.globalAlpha = 1;

  // Curva de FTP: AEPF = FTP / CPV
  ctx.strokeStyle = COLOR.ftp;
  ctx.lineWidth = 3;
  ctx.beginPath();
  let empezo = false;
  for (let i = 1; i <= 300; i++) {
    const v = (xMax * i) / 300;
    const f = ftp / v;
    if (f > yMax * 1.2) continue;
    if (!empezo) ctx.moveTo(X(v), Y(f));
    else ctx.lineTo(X(v), Y(f));
    empezo = true;
  }
  ctx.stroke();

  // Líneas del cruce
  ctx.strokeStyle = COLOR.cruce;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(X(cruce.cpv), area.y);
  ctx.lineTo(X(cruce.cpv), area.y + area.h);
  ctx.moveTo(area.x, Y(cruce.aepf));
  ctx.lineTo(area.x + area.w, Y(cruce.aepf));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Etiqueta de la curva de FTP, cerca del borde derecho
  const vEtiqueta = xMax * 0.97;
  ctx.fillStyle = COLOR.texto;
  ctx.font = fuente(600, 17);
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText(`FTP ${Math.round(ftp)} W`, X(vEtiqueta), Y(Math.min(ftp / vEtiqueta, yMax)) - 8);

  // Porcentaje en cada cuadrante, en su esquina
  const caja = (q: (typeof CUADRANTES)[number], x: number, y: number, alinear: CanvasTextAlign) => {
    ctx.textAlign = alinear;
    ctx.textBaseline = "top";
    ctx.font = fuente(700, 30);
    const texto = `${INFO_CUADRANTE[q].nombre} ${formatoNumero(porcentajes[q], 1)} %`;
    const ancho = ctx.measureText(texto).width + 20;
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(alinear === "left" ? x - 10 : x - ancho + 10, y - 6, ancho, 44);
    ctx.fillStyle = COLOR.texto;
    ctx.fillText(texto, x, y);
  };
  caja("q2", area.x + 18, area.y + 16, "left");
  caja("q1", area.x + area.w - 18, area.y + 16, "right");
  caja("q3", area.x + 18, area.y + area.h - 52, "left");
  caja("q4", area.x + area.w - 18, area.y + area.h - 52, "right");

  // Cruce
  ctx.fillStyle = COLOR.textoSuave;
  ctx.font = fuente(400, 15);
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(
    `Cruce: ${formatoNumero(cruce.aepf, 1)} N · ${formatoNumero(cruce.cpv, 3)} m/s`,
    Math.min(X(cruce.cpv) + 8, area.x + area.w - 260),
    Y(cruce.aepf) - 6,
  );
}

/** El lienzo como PNG. */
export function lienzoAPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo crear la imagen."))), "image/png"));
}
