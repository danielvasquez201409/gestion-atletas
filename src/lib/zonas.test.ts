import { describe, expect, it } from "vitest";
import {
  calcularCss,
  validarTestCss,
  zonasFrecuencia,
  zonasNatacion,
  zonasPotencia,
  zonasRitmoCarrera,
} from "./zonas";

describe("zonasPotencia (Coggan, % del FTP)", () => {
  it("calcula las 5 zonas para un FTP de 250 W", () => {
    expect(zonasPotencia(250).map((z) => z.rango)).toEqual([
      "hasta 138 W",
      "139–188 W",
      "189–225 W",
      "226–263 W",
      "264–300 W",
    ]);
  });

  it("numera y nombra las zonas", () => {
    const zonas = zonasPotencia(200);
    expect(zonas.map((z) => z.numero)).toEqual([1, 2, 3, 4, 5]);
    expect(zonas[3].nombre).toBe("Umbral");
  });
});

describe("zonasFrecuencia (Coggan, % de la FC umbral)", () => {
  it("calcula las 5 zonas para una FC umbral de 170 ppm", () => {
    expect(zonasFrecuencia(170).map((z) => z.rango)).toEqual([
      "hasta 116 ppm",
      "117–141 ppm",
      "142–160 ppm",
      "161–179 ppm",
      "más de 179 ppm",
    ]);
  });
});

describe("zonasRitmoCarrera", () => {
  it("calcula las 5 zonas para un ritmo umbral de 4:00 /km", () => {
    // 240 s: 129 % = 309,6 s; 114 % = 273,6 s; 106 % = 254,4 s; 99 % = 237,6 s.
    expect(zonasRitmoCarrera(240).map((z) => z.rango)).toEqual([
      "más lento que 5:10 /km",
      "4:34–5:10 /km",
      "4:14–4:34 /km",
      "3:58–4:14 /km",
      "más rápido que 3:58 /km",
    ]);
  });
});

describe("natación por CSS", () => {
  it("calcula la CSS con el test 400/200", () => {
    // 400 m en 6:40 (400 s) y 200 m en 3:10 (190 s): (400 − 190) / 2 = 105 s = 1:45 /100 m.
    expect(calcularCss(400, 190)).toBe(105);
  });

  it("calcula las 5 zonas para una CSS de 1:45 /100 m", () => {
    expect(zonasNatacion(105).map((z) => z.rango)).toEqual([
      "más lento que 2:00 /100 m",
      "1:53–2:00 /100 m",
      "1:48–1:53 /100 m",
      "1:43–1:48 /100 m",
      "más rápido que 1:43 /100 m",
    ]);
    expect(zonasNatacion(105)[3].nombre).toBe("Umbral (CSS)");
  });

  it("valida tiempos razonables del test", () => {
    expect(validarTestCss(400, 190)).toEqual({ ok: true, css: 105 });
    expect(validarTestCss(190, 400).ok).toBe(false);
    expect(validarTestCss(190, 190).ok).toBe(false);
    // 400 m en solo 1,5 veces el 200 m: casi seguro un error al escribir.
    expect(validarTestCss(285, 190).ok).toBe(false);
  });

  it("redondea la CSS al segundo", () => {
    expect(validarTestCss(401, 190)).toEqual({ ok: true, css: 106 });
  });
});
