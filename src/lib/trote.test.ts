import { describe, expect, it } from "vitest";
import type { Cuadro, Punto } from "./bikefit";
import { RANGOS_TROTE_INICIALES, agruparApoyos, resumirTroteFrontal, resumirTroteLateral, tipoDePisada } from "./trote";

const p = (x: number, y: number, visible = 1): Punto => ({ x, y, visible });
const vacios = () => Array.from({ length: 33 }, () => p(0, 0, 0));

/** Rodilla por cinemática inversa: muslo y pierna de 100 px, rodilla hacia adelante. */
function rodilla(cadera: Punto, tobillo: Punto, dir: number): Punto {
  const d = Math.min(199, Math.hypot(tobillo.x - cadera.x, tobillo.y - cadera.y));
  const mx = (cadera.x + tobillo.x) / 2, my = (cadera.y + tobillo.y) / 2;
  const h = Math.sqrt(100 * 100 - (d / 2) ** 2);
  const ux = (tobillo.x - cadera.x) / d, uy = (tobillo.y - cadera.y) / d;
  // perpendicular; se elige la que apunta en la dirección de carrera
  let px = -uy, py = ux;
  if (Math.sign(px) !== dir) { px = -px; py = -py; }
  return p(mx + px * h, my + py * h);
}

/** Corredor de lado en cinta, corriendo hacia la derecha. Zancada de 0,7 s, apoyo del 35 %. */
function trotarLateral(segundos = 6, fps = 60): Cuadro[] {
  const T = 0.7, apoyo = 0.35, dir = 1;
  const cadera = p(300, 300);
  return Array.from({ length: Math.round(segundos * fps) }, (_, k) => {
    const t = k / fps;
    const fase = (t % T) / T;
    let tob: Punto, puntaArriba = 0;
    if (fase < apoyo) {
      const u = fase / apoyo;
      tob = p(340 - 100 * u, 480);
      puntaArriba = u < 0.08 ? 7 : 0; // contacto de talón
    } else {
      const u = (fase - apoyo) / (1 - apoyo);
      tob = p(240 + 100 * u, 480 - 70 * Math.sin(Math.PI * u));
      puntaArriba = u > 0.85 ? 7 : 0; // el pie llega con la punta arriba
    }
    const pts = vacios();
    pts[11] = p(310, 150); pts[13] = p(330, 220); // hombro y codo izquierdos (cerca de la cámara)
    pts[23] = cadera;
    pts[25] = rodilla(cadera, tob, dir);
    pts[27] = tob;
    pts[29] = p(tob.x - 10, tob.y + 8); // talón
    pts[31] = p(tob.x + 25, tob.y + 8 - puntaArriba); // punta
    for (const i of [12, 24, 26, 28, 30, 32]) pts[i] = p(0, 0, 0.2);
    return { t, puntos: pts };
  });
}

describe("apoyos", () => {
  it("agrupa cuadros en el piso y descarta los cortados por los bordes", () => {
    const enPiso = [true, true, false, false, true, true, true, false, false, true, false, true, true];
    // 9 y 11 se unen (hueco de un cuadro) y ese apoyo llega al final: se descarta.
    expect(agruparApoyos(enPiso)).toEqual([{ inicio: 4, fin: 6 }]);
  });
  it("clasifica la pisada por el ángulo del pie", () => {
    expect(tipoDePisada(15)).toBe("talon");
    expect(tipoDePisada(3)).toBe("medio");
    expect(tipoDePisada(-5)).toBe("antepie");
  });
});

describe("trote lateral", () => {
  const cuadros = trotarLateral();
  const r = resumirTroteLateral(cuadros, RANGOS_TROTE_INICIALES);

  it("cuenta los apoyos y calcula la cadencia", () => {
    expect(r.lado).toBe("izquierda");
    expect(r.contactos).toBeGreaterThanOrEqual(7);
    // zancada de 0,7 s → 171 pasos/min
    expect(r.metricas.cadencia!.promedio).toBeGreaterThanOrEqual(168);
    expect(r.metricas.cadencia!.promedio).toBeLessThanOrEqual(174);
    expect(r.metricas.cadencia!.estado).toBe("fuera");
  });

  it("detecta contacto de talón, sobrezancada y tiempo de contacto", () => {
    expect(r.pisadas.talon).toBeGreaterThan(r.pisadas.medio + r.pisadas.antepie);
    expect(r.metricas.sobrezancada!.promedio).toBeGreaterThan(0);
    expect(r.metricas.tiempo_contacto!.promedio).toBeGreaterThan(200);
    expect(r.metricas.tiempo_contacto!.promedio).toBeLessThan(320);
    expect(r.metricas.rodilla_apoyo!.promedio).toBeGreaterThan(r.metricas.rodilla_contacto!.promedio);
    expect(r.ejemplo).not.toBeNull();
  });

  it("el apoyo medio es cuando la cadera pasa sobre el tobillo, entre contacto y despegue", () => {
    const e = r.ejemplo!;
    expect(e.apoyo).toBeGreaterThan(e.contacto);
    expect(e.apoyo).toBeLessThan(e.despegue);
    const c = cuadros.find((x) => x.t === e.apoyo)!;
    expect(Math.abs(c.puntos![27].x - c.puntos![23].x)).toBeLessThan(5);
  });

  it("guarda el cuadro de flexión máxima de la rodilla del apoyo típico", () => {
    const e = r.ejemplo!;
    expect(e.flexion).toBeDefined();
    expect(e.flexion!.t).toBeGreaterThanOrEqual(e.contacto);
    expect(e.flexion!.t).toBeLessThanOrEqual(e.despegue);
    expect(e.flexion!.grados).toBeGreaterThan(r.metricas.rodilla_contacto!.min);
  });
});

describe("trote frontal", () => {
  /** De frente: la izquierda del atleta queda a la derecha de la imagen. */
  function trotarFrontal(cruzaIzquierda: boolean, caidaGrados = 5, segundos = 6, fps = 60): Cuadro[] {
    const T = 0.7;
    return Array.from({ length: Math.round(segundos * fps) }, (_, k) => {
      const t = k / fps;
      const fase = (t % T) / T;
      const apoyoIzq = fase < 0.35, apoyoDer = fase >= 0.5 && fase < 0.85;
      const inc = (caidaGrados * Math.PI) / 180 * 40;
      const pts = vacios();
      // pelvis: en apoyo izquierdo baja la cadera derecha y viceversa
      pts[23] = p(220, 300 + (apoyoDer ? inc : 0)); // cadera izquierda
      pts[24] = p(180, 300 + (apoyoIzq ? inc : 0)); // cadera derecha
      const xIzq = cruzaIzquierda ? 195 : 215;
      pts[25] = p(218, 400); pts[27] = p(xIzq, apoyoIzq ? 500 : 440);
      pts[26] = p(182, 400); pts[28] = p(190, apoyoDer ? 500 : 440);
      return { t, puntos: pts };
    });
  }

  it("mide la alineación y detecta el cruce del eje", () => {
    const r = resumirTroteFrontal(trotarFrontal(true));
    expect(r.izquierda!.cruces).toBeGreaterThan(0);
    expect(r.izquierda!.alineacion).toBeLessThan(0);
    expect(r.derecha!.alineacion).toBeGreaterThan(0);
    expect(r.difAlineacion).toBeGreaterThan(15);
  });

  it("mide la caída de la cadera contraria en cada apoyo", () => {
    const r = resumirTroteFrontal(trotarFrontal(false, 5));
    expect(r.izquierda!.caida).toBeGreaterThan(2);
    expect(r.derecha!.caida).toBeGreaterThan(2);
    expect(r.difCaida).toBeLessThan(2);
  });
});

describe("guardar", () => {
  it("valida un análisis lateral real y arma su texto", async () => {
    const { validarAnalisisTrote } = await import("./validacion/bikefit");
    const { textoResumenTrote } = await import("./trote");
    const r = resumirTroteLateral(trotarLateral(), RANGOS_TROTE_INICIALES);
    const a = { version: 1 as const, deporte: "trote" as const, vista: "lateral" as const, rangos: RANGOS_TROTE_INICIALES, resumen: r };
    expect(validarAnalisisTrote(JSON.parse(JSON.stringify(a)))).not.toBeNull();
    expect(textoResumenTrote(a)).toContain("cadencia");
    expect(textoResumenTrote(a)).toContain("Pisada: talón");
  });
});

describe("rangos guardados antes de una medida nueva", () => {
  it("la medida que falta queda informativa y el resto se conserva", async () => {
    const { leerRangosTrote } = await import("./validacion/bikefit");
    const viejo: Record<string, unknown> = { ...RANGOS_TROTE_INICIALES, cadencia: { min: 170, max: 180 } };
    delete viejo.codo;
    const r = leerRangosTrote(viejo);
    expect(r.cadencia).toEqual({ min: 170, max: 180 });
    expect(r.codo).toBeNull();
  });
});
