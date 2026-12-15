import { describe, expect, it } from "vitest";
import { aIntervalo, desdeIntervalo, formatearTiempo, leerTiempo } from "./tiempos";

describe("leerTiempo", () => {
  it("lee h:mm:ss y mm:ss", () => {
    expect(leerTiempo("5:12:33")).toBe(18753);
    expect(leerTiempo("12:05:00")).toBe(43500);
    expect(leerTiempo("45:10")).toBe(2710);
    expect(leerTiempo(" 1:25 ")).toBe(85);
  });

  it("rechaza formatos ambiguos o inválidos", () => {
    expect(leerTiempo("75:00")).toBeNull(); // más de una hora: escribir 1:15:00
    expect(leerTiempo("5:60:00")).toBeNull();
    expect(leerTiempo("5.12.33")).toBeNull();
    expect(leerTiempo("")).toBeNull();
  });
});

describe("formatearTiempo", () => {
  it("muestra horas solo cuando hacen falta", () => {
    expect(formatearTiempo(18753)).toBe("5:12:33");
    expect(formatearTiempo(2710)).toBe("45:10");
    expect(formatearTiempo(85)).toBe("1:25");
    expect(formatearTiempo(3600)).toBe("1:00:00");
  });
});

describe("intervalos de Postgres", () => {
  it("convierte en ambos sentidos", () => {
    expect(aIntervalo(18753)).toBe("5:12:33");
    expect(desdeIntervalo("05:12:33")).toBe(18753);
    expect(desdeIntervalo("00:01:25")).toBe(85);
    expect(desdeIntervalo("1 day 02:00:00")).toBe(93600);
    expect(desdeIntervalo("30:00:00")).toBe(108000);
    expect(desdeIntervalo("00:45:10.4")).toBe(2710);
  });

  it("devuelve null si no hay valor o no se reconoce", () => {
    expect(desdeIntervalo(null)).toBeNull();
    expect(desdeIntervalo("abc")).toBeNull();
  });
});
