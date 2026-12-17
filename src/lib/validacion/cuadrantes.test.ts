import { describe, expect, it } from "vitest";
import { validarGuardarCuadrantes } from "./cuadrantes";

const base = {
  id: "0f8fad5b-d9cb-469f-a165-70867728950e",
  fecha: "2026-12-10",
  tipo: "test",
  protocolo: "20min",
  ftp: 238,
  cadencia_umbral: 92,
  biela_mm: 172.5,
  inicio_s: 600,
  fin_s: 1800,
  potencia_media: 250,
  segundos_pedaleando: 1200,
  q1: 20,
  q2: 30,
  q3: 10,
  q4: 40,
  esfuerzo_5min: false,
  referencia_id: null,
  con_imagen: true,
  notas: "",
};

describe("guardar análisis por cuadrantes", () => {
  it("acepta un test de 20 min completo", () => {
    expect(validarGuardarCuadrantes(base).ok).toBe(true);
  });

  it("acepta una carrera con su test de referencia", () => {
    const r = validarGuardarCuadrantes({ ...base, tipo: "carrera", protocolo: null, esfuerzo_5min: null, referencia_id: base.id });
    expect(r.ok).toBe(true);
  });

  it("rechaza lo que no cuadra", () => {
    const error = (cambios: object) => {
      const r = validarGuardarCuadrantes({ ...base, ...cambios });
      return r.ok ? null : r.error;
    };
    expect(error({ esfuerzo_5min: null })).toMatch("5 min");
    expect(error({ protocolo: "rampa" })).toMatch("5 min");
    expect(error({ tipo: "carrera", esfuerzo_5min: null })).toMatch("protocolo");
    expect(error({ fin_s: 600 })).toMatch("después del inicio");
    expect(error({ q1: 50 })).toMatch("100");
    expect(error({ ftp: 20 })).toMatch("FTP");
    expect(error({ biela_mm: 100 })).toMatch("biela");
  });
});
