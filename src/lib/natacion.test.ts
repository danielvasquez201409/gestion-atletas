import { describe, expect, it } from "vitest";
import {
  RANGOS_NATACION_INICIALES,
  brazadasPorRespiracion,
  frecuenciaDe,
  resumirNatacion,
  textoResumenNatacion,
  valorDeMarca,
  type Marca,
} from "./natacion";

const marca = (m: Partial<Marca> & Pick<Marca, "tipo">): Marca => ({ t: 0, lado: "derecha", puntos: [], ...m });

describe("valor de cada marca", () => {
  it("codo: ángulo hombro–codo–muñeca", () => {
    // Brazo horizontal y antebrazo vertical: 90°.
    expect(valorDeMarca(marca({ tipo: "salida", puntos: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }] }))).toBe(90);
    expect(valorDeMarca(marca({ tipo: "salida", puntos: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 0 }] }))).toBe(180);
  });

  it("cuerpo: positivo cuando la cadera va más abajo (y crece hacia abajo)", () => {
    expect(valorDeMarca(marca({ tipo: "cuerpo", puntos: [{ x: 0, y: 0 }, { x: 100, y: 10 }] }))).toBeCloseTo(5.7, 1);
    // Da igual si nada hacia la izquierda o hacia la derecha.
    expect(valorDeMarca(marca({ tipo: "cuerpo", puntos: [{ x: 100, y: 0 }, { x: 0, y: 10 }] }))).toBeCloseTo(5.7, 1);
  });

  it("entrada: % del ancho de hombros respecto al hombro de esa mano", () => {
    // Hombros en x=400 (propio) y x=600 (otro): afuera es hacia x menores.
    const e = (x: number) => valorDeMarca(marca({ tipo: "entrada", puntos: [{ x: 400, y: 0 }, { x: 600, y: 0 }, { x, y: 50 }] }));
    expect(e(400)).toBe(0);
    expect(e(360)).toBe(20); // afuera
    expect(e(460)).toBe(-30); // hacia el centro
    expect(e(520)).toBe(-60); // cruzó el eje (centro en x=500)
  });

  it("sin todos los puntos no hay valor", () => {
    expect(valorDeMarca(marca({ tipo: "salida", puntos: [{ x: 0, y: 0 }] }))).toBeNull();
    expect(valorDeMarca(marca({ tipo: "brazada" }))).toBeNull();
  });
});

describe("frecuencia y respiración", () => {
  it("con las dos manos marcadas cuenta cada entrada", () => {
    const e = [0, 1, 2, 3, 4].map((t, k) => ({ t, lado: k % 2 ? ("izquierda" as const) : ("derecha" as const) }));
    expect(frecuenciaDe(e)).toBe(60);
  });

  it("con un solo brazo marcado, cada ciclo son dos brazadas", () => {
    expect(frecuenciaDe([0, 2, 4].map((t) => ({ t, lado: "derecha" as const })))).toBe(60);
    expect(frecuenciaDe([{ t: 0, lado: "derecha" }])).toBeNull();
  });

  it("respira cada 3 brazadas (las dos manos marcadas)", () => {
    const e = Array.from({ length: 10 }, (_, k) => ({ t: k, lado: k % 2 ? ("izquierda" as const) : ("derecha" as const) }));
    expect(brazadasPorRespiracion([0.5, 3.5, 6.5], e)).toEqual([3, 3]);
  });

  it("no cuenta tramos sin marcas de mano alrededor", () => {
    expect(brazadasPorRespiracion([0.5, 3.5], [{ t: 1, lado: "derecha" }, { t: 2, lado: "derecha" }])).toEqual([]);
  });
});

describe("resumen", () => {
  const marcas: Marca[] = [
    marca({ tipo: "salida", lado: "derecha", puntos: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }] }),
    marca({ tipo: "salida", lado: "izquierda", puntos: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 100 }] }),
    marca({ tipo: "entrada", lado: "izquierda", puntos: [{ x: 400, y: 0 }, { x: 600, y: 0 }, { x: 520, y: 50 }] }),
    marca({ tipo: "respiracion", t: 1, lado: "derecha" }),
    marca({ tipo: "brazada", t: 0 }),
    marca({ tipo: "brazada", t: 1 }),
    marca({ tipo: "brazada", t: 2 }),
  ];
  const r = resumirNatacion(marcas, RANGOS_NATACION_INICIALES);

  it("promedia, separa por brazo y cuenta cruces", () => {
    expect(r.metricas.codo_salida).toMatchObject({ promedio: 112.5, muestras: 2, estado: "fuera" });
    expect(r.derecha.codo_salida?.promedio).toBe(90);
    expect(r.izquierda.codo_salida?.promedio).toBe(135);
    expect(r.izquierda.cruces).toBe(1);
    expect(r.metricas.entrada?.estado).toBe("fuera");
    expect(r.derecha.respiraciones).toBe(1);
    expect(r.metricas.frecuencia?.promedio).toBe(120);
  });

  it("arma el texto para la ficha", () => {
    const t = textoResumenNatacion({ version: 1, deporte: "natacion", vista: "lateral", rangos: RANGOS_NATACION_INICIALES, resumen: r });
    expect(t).toContain("codo antes de salir 112.5° (fuera de rango)");
    expect(t).toContain("cruza el eje del cuerpo 1 vez");
  });
});

describe("guardar", () => {
  it("valida un análisis completo", async () => {
    const { validarAnalisisNatacion } = await import("./validacion/bikefit");
    const resumen = resumirNatacion([marca({ tipo: "salida", puntos: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }] })], RANGOS_NATACION_INICIALES);
    const a = { version: 1, deporte: "natacion", vista: "lateral", rangos: RANGOS_NATACION_INICIALES, resumen };
    expect(validarAnalisisNatacion(JSON.parse(JSON.stringify(a)))).not.toBeNull();
    expect(validarAnalisisNatacion({ ...a, deporte: "trote" })).toBeNull();
  });
});

describe("medir ángulo libre", () => {
  it("da el ángulo en el vértice y no entra en las medidas", () => {
    const m = marca({ tipo: "angulo", puntos: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }] });
    expect(valorDeMarca(m)).toBe(90);
    expect(resumirNatacion([m], RANGOS_NATACION_INICIALES).metricas).toEqual({});
  });
});
