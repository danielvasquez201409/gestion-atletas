import { describe, expect, it } from "vitest";
import { calcularFtp, estadoTest, formatearAntiguedad, prioridad, resumenTest, ritmo5k, validarTest } from "./tests";

const HOY = "2026-12-17";

describe("estadoTest", () => {
  it("sin test registrado", () => {
    expect(estadoTest("ftp", null, HOY)).toEqual({ estado: "sin_registro" });
  });

  it("FTP, CSS y 5 km vencen a las 8 semanas", () => {
    expect(estadoTest("ftp", "2026-12-01", HOY)).toMatchObject({ estado: "al_dia", dias: 16 });
    // 56 días de vigencia: el 22 oct vence el 17 dic (hoy) → por vencer, no vencido.
    expect(estadoTest("css", "2026-10-22", HOY)).toMatchObject({ estado: "por_vencer", diasParaVencer: 0, vence: HOY });
    expect(estadoTest("5k", "2026-10-21", HOY)).toMatchObject({ estado: "vencido", dias: 57 });
  });

  it("los técnicos vencen a las 20 semanas", () => {
    expect(estadoTest("bikefit", "2026-09-01", HOY)).toMatchObject({ estado: "al_dia" });
    expect(estadoTest("tecnico_natacion", "2026-07-29", HOY)).toMatchObject({ estado: "vencido", dias: 140 + 1 });
  });

  it("avisa 14 días antes", () => {
    expect(estadoTest("ftp", "2026-11-05", HOY)).toMatchObject({ estado: "por_vencer", diasParaVencer: 14 });
    expect(estadoTest("ftp", "2026-11-06", HOY)).toMatchObject({ estado: "al_dia", diasParaVencer: 15 });
  });

  it("ordena primero lo que nunca se hizo y luego lo más vencido", () => {
    const lista = [
      estadoTest("ftp", "2026-12-01", HOY),
      estadoTest("ftp", null, HOY),
      estadoTest("ftp", "2026-09-01", HOY),
    ].sort((a, b) => prioridad(b) - prioridad(a));
    expect(lista.map((e) => e.estado)).toEqual(["sin_registro", "vencido", "al_dia"]);
  });
});

describe("cálculos", () => {
  it("FTP es el 95 % de la potencia de 20 min", () => {
    expect(calcularFtp(250)).toBe(238);
  });
  it("ritmo medio de 5 km", () => {
    expect(ritmo5k(22 * 60 + 30)).toBe(270);
  });
  it("antigüedad en días o semanas", () => {
    expect(formatearAntiguedad(0)).toBe("hoy");
    expect(formatearAntiguedad(9)).toBe("9 días");
    expect(formatearAntiguedad(87)).toBe("12 semanas");
  });
  it("resumen para mostrar", () => {
    const base = { tiempo_400: null, tiempo_200: null, potencia_20: null, tiempo_5k: null };
    expect(resumenTest({ ...base, tipo: "ftp", potencia_20: 250, resultado: 238 })).toBe("FTP 238 W (20 min a 250 W)");
    expect(resumenTest({ ...base, tipo: "ftp", resultado: 300, protocolo_ftp: "rampa" })).toBe("FTP 300 W (rampa)");
    expect(resumenTest({ ...base, tipo: "ftp", resultado: 260, protocolo_ftp: "manual" })).toBe("FTP 260 W (manual)");
    expect(resumenTest({ ...base, tipo: "5k", tiempo_5k: 1350, resultado: 270 })).toBe("22:30 · 4:30 /km");
    expect(resumenTest({ ...base, tipo: "css", tiempo_400: 400, tiempo_200: 190, resultado: 105 })).toBe(
      "CSS 1:45 /100 m (400 m 6:40 · 200 m 3:10)",
    );
    expect(resumenTest({ ...base, tipo: "bikefit", resultado: null })).toBeNull();
  });
});

describe("validarTest", () => {
  it("FTP calcula el resultado", () => {
    const r = validarTest({ tipo: "ftp", fecha: HOY, potencia_20: "250" }, HOY);
    expect(r).toMatchObject({ ok: true, datos: { potencia_20: 250, resultado: 238 } });
  });
  it("FTP rechaza potencias sin sentido", () => {
    expect(validarTest({ tipo: "ftp", fecha: HOY, potencia_20: "40" }, HOY).ok).toBe(false);
    expect(validarTest({ tipo: "ftp", fecha: HOY, potencia_20: "700" }, HOY).ok).toBe(false);
  });
  it("CSS reusa la validación de tiempos", () => {
    expect(validarTest({ tipo: "css", fecha: HOY, tiempo_400: "6:40", tiempo_200: "3:10" }, HOY)).toMatchObject({
      ok: true,
      datos: { resultado: 105 },
    });
    const r = validarTest({ tipo: "css", fecha: HOY, tiempo_400: "3:10", tiempo_200: "6:40" }, HOY);
    expect(r.ok).toBe(false);
  });
  it("5 km acepta m:ss y h:mm:ss", () => {
    expect(validarTest({ tipo: "5k", fecha: HOY, tiempo_5k: "22:30" }, HOY)).toMatchObject({ ok: true, datos: { resultado: 270 } });
    expect(validarTest({ tipo: "5k", fecha: HOY, tiempo_5k: "0:35:00" }, HOY)).toMatchObject({ ok: true, datos: { tiempo_5k: 2100 } });
    expect(validarTest({ tipo: "5k", fecha: HOY, tiempo_5k: "5:00" }, HOY).ok).toBe(false);
  });
  it("los técnicos exigen anotaciones", () => {
    expect(validarTest({ tipo: "bikefit", fecha: HOY, notas: "  " }, HOY)).toMatchObject({ ok: false, errores: { notas: expect.any(String) } });
    expect(validarTest({ tipo: "tecnico_trote", fecha: HOY, notas: "Apoyo de talón" }, HOY)).toMatchObject({ ok: true });
  });
  it("rechaza fechas futuras y tipos desconocidos", () => {
    expect(validarTest({ tipo: "ftp", fecha: "2026-12-18", potencia_20: "250" }, HOY)).toMatchObject({ ok: false, errores: { fecha: expect.any(String) } });
    expect(validarTest({ tipo: "velocidad", fecha: HOY }, HOY).ok).toBe(false);
  });
});
