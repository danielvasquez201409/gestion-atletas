import { describe, expect, it } from "vitest";
import {
  esquemaLesion,
  esquemaObjetivo,
  validarAtleta,
  validarCon,
  validarMedida,
  validarMedidasIniciales,
} from "./atleta";

const base = { nombre: "Ana Gómez", fecha_inicio: "2026-03-31" };

describe("validarAtleta", () => {
  it("acepta lo mínimo y convierte vacíos en null", () => {
    const r = validarAtleta({ ...base, eps: "  ", contacto: "" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.datos.nombre).toBe("Ana Gómez");
      expect(r.datos.eps).toBeNull();
      expect(r.datos.contacto).toBeNull();
      expect(r.datos.autorizacion_datos).toBe(false);
      expect(r.datos.sexo).toBeNull();
    }
  });

  it("exige nombre y fecha de inicio", () => {
    const r = validarAtleta({ nombre: " " });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errores.nombre).toBe("Escribe el nombre.");
      expect(r.errores.fecha_inicio).toBeDefined();
    }
  });

  it("exige fecha cuando se marca la autorización de datos", () => {
    const r = validarAtleta({ ...base, autorizacion_datos: "on" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.fecha_autorizacion).toBe("Indica la fecha de la autorización.");
    expect(validarAtleta({ ...base, autorizacion_datos: "on", fecha_autorizacion: "2026-12-01" }).ok).toBe(true);
  });

  it("rechaza fechas y sexos inválidos", () => {
    const r = validarAtleta({ ...base, fecha_nacimiento: "2026-02-30", sexo: "x" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errores.fecha_nacimiento).toBe("Fecha inválida.");
      expect(r.errores.sexo).toBe("Opción inválida.");
    }
  });
});

describe("medidas", () => {
  it("toma solo las medidas iniciales escritas", () => {
    const r = validarMedidasIniciales({ medida_peso: "68,5", medida_ftp: "", medida_ritmo_umbral_carrera: "4:35" });
    expect(r).toEqual({
      ok: true,
      datos: [
        { tipo: "peso", valor: 68.5 },
        { tipo: "ritmo_umbral_carrera", valor: 275 },
      ],
    });
  });

  it("señala la medida inicial con error", () => {
    const r = validarMedidasIniciales({ medida_fc_max_bici: "500" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.medida_fc_max_bici).toContain("entre");
  });

  it("valida una medida nueva desde la ficha", () => {
    expect(validarMedida({ tipo: "ftp", valor: "260", fecha: "2026-12-14" })).toEqual({
      ok: true,
      datos: { tipo: "ftp", valor: 260, fecha: "2026-12-14" },
    });
    expect(validarMedida({ tipo: "otra", valor: "1", fecha: "2026-12-14" }).ok).toBe(false);
    expect(validarMedida({ tipo: "ftp", valor: "260", fecha: "" }).ok).toBe(false);
  });
});

describe("objetivos y lesiones", () => {
  it("valida un objetivo", () => {
    const r = validarCon(esquemaObjetivo, { descripcion: "70.3 Cartagena", principal: "on", meta: "Sub 5 horas" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.datos).toMatchObject({ descripcion: "70.3 Cartagena", principal: true, fecha_objetivo: null });
    expect(validarCon(esquemaObjetivo, { descripcion: "" }).ok).toBe(false);
  });

  it("valida una lesión", () => {
    expect(validarCon(esquemaLesion, { zona: "Rodilla derecha", estado: "activa" }).ok).toBe(true);
    const r = validarCon(esquemaLesion, { zona: "", estado: "rota" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errores.zona).toBe("Indica la zona.");
      expect(r.errores.estado).toBe("Estado inválido.");
    }
  });
});
