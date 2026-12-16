import { describe, expect, it } from "vitest";
import {
  RANGOS_INICIALES,
  angulo,
  detectarPedaladas,
  estadoDe,
  inclinacion,
  ladoVisible,
  resumirFrontal,
  resumirLateral,
  textoResumen,
  type Cuadro,
  type Punto,
} from "./bikefit";

const p = (x: number, y: number, visible = 1): Punto => ({ x, y, visible });

/** Ciclista de lado (lado izquierdo a la cámara) con la flexión de rodilla indicada. */
function cuadroLateral(t: number, flexion: number, visibleDerecha = 0.2): Cuadro {
  const puntos: Punto[] = Array.from({ length: 33 }, () => p(0, 0, 0));
  const th = (flexion * Math.PI) / 180;
  const izq = {
    hombro: p(100, -50), codo: p(150, 0), cadera: p(0, 0), rodilla: p(0, 100),
    tobillo: p(100 * Math.sin(th), 100 + 100 * Math.cos(th)),
  };
  const tob = izq.tobillo;
  Object.assign(izq, { pie: p(tob.x + 20, tob.y) });
  const idx = { hombro: 11, codo: 13, cadera: 23, rodilla: 25, tobillo: 27, pie: 31 } as const;
  for (const [k, i] of Object.entries(idx)) puntos[i] = (izq as Record<string, Punto>)[k];
  for (const i of [12, 14, 24, 26, 28, 32]) puntos[i] = p(0, 0, visibleDerecha);
  return { t, puntos };
}

/** 10 s de pedaleo a 90 rpm, 30 cuadros por segundo: flexión entre 38° y 110°. */
function pedaleo(abajo = 38, arriba = 110, rpm = 90): Cuadro[] {
  const f = rpm / 60;
  return Array.from({ length: 300 }, (_, i) => {
    const t = i / 30;
    const flex = (abajo + arriba) / 2 - ((arriba - abajo) / 2) * Math.cos(2 * Math.PI * f * t);
    return cuadroLateral(t, flex);
  });
}

describe("geometría", () => {
  it("ángulo recto y llano", () => {
    expect(angulo(p(1, 0), p(0, 0), p(0, 1))).toBeCloseTo(90);
    expect(angulo(p(-1, 0), p(0, 0), p(1, 0))).toBeCloseTo(180);
  });
  it("inclinación respecto a la horizontal", () => {
    expect(inclinacion(p(0, 0), p(10, 0))).toBeCloseTo(0);
    expect(inclinacion(p(0, 0), p(10, -10))).toBeCloseTo(45);
  });
});

describe("pedaladas", () => {
  it("cuenta las pedaladas y su flexión abajo y arriba", () => {
    const cuadros = pedaleo();
    const r = resumirLateral(cuadros, RANGOS_INICIALES.ruta);
    expect(r.lado).toBe("izquierda");
    expect(r.pedaladas).toBeGreaterThanOrEqual(13);
    expect(r.pedaladas).toBeLessThanOrEqual(15);
    expect(r.cadencia).toBeGreaterThanOrEqual(88);
    expect(r.cadencia).toBeLessThanOrEqual(92);
    expect(r.metricas.rodilla_abajo!.promedio).toBeCloseTo(38, 0);
    expect(r.metricas.rodilla_arriba!.promedio).toBeCloseTo(110, 0);
    expect(r.metricas.rodilla_abajo!.estado).toBe("bien");
  });

  it("mide tronco y cadera", () => {
    const r = resumirLateral(pedaleo(), RANGOS_INICIALES.ruta);
    expect(r.metricas.tronco!.promedio).toBeCloseTo(26.6, 0);
    // hombro (100,-50), cadera (0,0), rodilla (0,100): 116,6°
    expect(r.metricas.cadera!.promedio).toBeCloseTo(116.6, 0);
    expect(r.metricas.tobillo!.estado).toBe("info");
  });

  it("ignora movimientos pequeños que no son pedaladas", () => {
    const t = Array.from({ length: 90 }, (_, i) => i / 30);
    const flex = t.map((x) => 60 + 5 * Math.sin(2 * Math.PI * 1.5 * x));
    expect(detectarPedaladas(t, flex)).toHaveLength(0);
  });

  it("rodilla muy estirada queda fuera del rango", () => {
    const r = resumirLateral(pedaleo(25, 105), RANGOS_INICIALES.ruta);
    expect(r.metricas.rodilla_abajo!.estado).toBe("fuera");
  });

  it("elige el lado más visible", () => {
    expect(ladoVisible([cuadroLateral(0, 40, 0.1)])).toBe("izquierda");
  });
});

describe("estado frente al rango", () => {
  it("bien, en el límite (±3°), fuera e informativo", () => {
    const r = { min: 33, max: 43 };
    expect(estadoDe(40, r)).toBe("bien");
    expect(estadoDe(45, r)).toBe("limite");
    expect(estadoDe(31, r)).toBe("limite");
    expect(estadoDe(47, r)).toBe("fuera");
    expect(estadoDe(10, null)).toBe("info");
  });
});

describe("vista frontal", () => {
  /** Atleta de frente: su izquierda queda a la derecha de la imagen. */
  function cuadroFrontal(t: number, desvioIzq: number, desvioDer: number): Cuadro {
    const puntos: Punto[] = Array.from({ length: 33 }, () => p(0, 0, 0));
    puntos[23] = p(220, 0); puntos[25] = p(220 + desvioIzq, 100); puntos[27] = p(220, 200);
    puntos[24] = p(180, 0); puntos[26] = p(180 - desvioDer, 100); puntos[28] = p(180, 200);
    return { t, puntos };
  }

  it("mide el recorrido de cada rodilla y la diferencia entre ellas", () => {
    const cuadros = Array.from({ length: 60 }, (_, i) => cuadroFrontal(i / 30, 10 * Math.sin(i / 5), 2 * Math.sin(i / 5)));
    const r = resumirFrontal(cuadros);
    expect(r.izquierda!.recorrido).toBeGreaterThan(r.derecha!.recorrido);
    expect(r.diferencia).toBeGreaterThan(5);
  });

  it("rodilla hacia afuera da desvío positivo en los dos lados", () => {
    const r = resumirFrontal([cuadroFrontal(0, 10, 10)]);
    expect(r.izquierda!.promedio).toBeGreaterThan(0);
    expect(r.derecha!.promedio).toBeGreaterThan(0);
  });
});

describe("texto de resumen", () => {
  it("resume la vista lateral con los estados", () => {
    const r = resumirLateral(pedaleo(25, 105), RANGOS_INICIALES.ruta);
    const texto = textoResumen({ version: 1, vista: "lateral", modalidad: "ruta", rangos: RANGOS_INICIALES.ruta, resumen: r });
    expect(texto).toContain("Video lateral (Ruta)");
    expect(texto).toContain("rodilla abajo 25° (fuera de rango)");
    expect(r.ejemplo).not.toBeNull();
  });
});
