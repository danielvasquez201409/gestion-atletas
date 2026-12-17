import { describe, expect, it } from "vitest";
import { GRUPOS_MEDIDA, TIPOS_MEDIDA, formatearMedida, formatearRitmo, leerMedida, leerRitmo, valorParaCampo } from "./medidas";

describe("ritmos", () => {
  it("convierte m:ss a segundos y de vuelta", () => {
    expect(leerRitmo("4:35")).toBe(275);
    expect(leerRitmo(" 1:05 ")).toBe(65);
    expect(formatearRitmo(275)).toBe("4:35");
    expect(formatearRitmo(65)).toBe("1:05");
  });

  it("rechaza formatos inválidos", () => {
    expect(leerRitmo("4:60")).toBeNull();
    expect(leerRitmo("435")).toBeNull();
    expect(leerRitmo("4.35")).toBeNull();
  });
});

describe("leerMedida", () => {
  it("acepta peso con coma decimal", () => {
    expect(leerMedida("peso", "68,5")).toEqual({ ok: true, valor: 68.5 });
    expect(leerMedida("peso", "70")).toEqual({ ok: true, valor: 70 });
  });

  it("acepta ritmos dentro del rango", () => {
    expect(leerMedida("ritmo_umbral_carrera", "4:35")).toEqual({ ok: true, valor: 275 });
    expect(leerMedida("ritmo_umbral_natacion", "1:45")).toEqual({ ok: true, valor: 105 });
  });

  it("rechaza valores fuera de rango con un mensaje claro", () => {
    const r = leerMedida("fc_max_trote", "300");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("entre 100 y 230");
    const ritmo = leerMedida("ritmo_umbral_carrera", "1:00");
    expect(ritmo.ok).toBe(false);
    if (!ritmo.ok) expect(ritmo.error).toContain("2:30 y 15:00 /km");
  });

  it("rechaza texto que no es número", () => {
    expect(leerMedida("ftp", "doscientos").ok).toBe(false);
    expect(leerMedida("ritmo_umbral_carrera", "4.35").ok).toBe(false);
  });
});

describe("formato para mostrar", () => {
  it("incluye unidad y usa coma decimal", () => {
    expect(formatearMedida("peso", 68.5)).toBe("68,5 kg");
    expect(formatearMedida("ritmo_umbral_carrera", 275)).toBe("4:35 /km");
    expect(formatearMedida("ftp", 250)).toBe("250 W");
  });

  it("prepara el valor para un campo de formulario", () => {
    expect(valorParaCampo("peso", 68.5)).toBe("68,5");
    expect(valorParaCampo("ritmo_umbral_natacion", 105)).toBe("1:45");
  });
});

describe("grupos de medidas", () => {
  it("cada medida está en un solo grupo", () => {
    const enGrupos = GRUPOS_MEDIDA.flatMap((g) => g.tipos);
    expect([...enGrupos].sort()).toEqual([...TIPOS_MEDIDA].sort());
  });
});
