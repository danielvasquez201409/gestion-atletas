import { describe, expect, it } from "vitest";
import { validarCarrera } from "./carrera";

const ATLETA = "f1b33283-cf32-4291-a582-bffffaa80eaa";
const base = { atleta_id: ATLETA, nombre: "70.3 Cartagena", fecha: "2027-03-14" };

describe("validarCarrera", () => {
  it("sin resultado queda planeada", () => {
    const r = validarCarrera({ ...base, tipo: "Triatlón", lugar: "", resultado: "" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.datos.carrera.estado).toBe("planeada");
      expect(r.datos.carrera.resultado).toBeNull();
      expect(r.datos.carrera.lugar).toBeNull();
      expect(r.datos.segmentos).toEqual([]);
    }
  });

  it("con resultado queda completada, con posiciones y segmentos", () => {
    const r = validarCarrera({
      ...base,
      resultado: "5:12:33",
      posicion_categoria: "4",
      posicion_general: "120",
      segmento_natacion: "38:10",
      segmento_t1: "3:05",
      segmento_bici: "2:45:00",
      segmento_t2: "",
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.datos.carrera).toMatchObject({
        estado: "completada",
        resultado: 18753,
        posicion_categoria: 4,
        posicion_general: 120,
      });
      expect(r.datos.segmentos).toEqual([
        { segmento: "natacion", segundos: 2290 },
        { segmento: "t1", segundos: 185 },
        { segmento: "bici", segundos: 9900 },
      ]);
    }
  });

  it("exige atleta, nombre y fecha", () => {
    const r = validarCarrera({ atleta_id: "", nombre: " ", fecha: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errores.atleta_id).toBe("Elige el atleta.");
      expect(r.errores.nombre).toBe("Escribe el nombre de la carrera.");
      expect(r.errores.fecha).toBe("Indica la fecha.");
    }
  });

  it("señala tiempos y posiciones inválidos", () => {
    const r = validarCarrera({ ...base, resultado: "75:00", posicion_general: "0", segmento_t1: "abc" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errores.resultado).toContain("h:mm:ss");
      expect(r.errores.posicion_general).toContain("mayor que 0");
      expect(r.errores.segmento_t1).toContain("h:mm:ss");
    }
  });
});

describe("valoresDeCarrera", () => {
  it("convierte la carrera guardada en valores del formulario", async () => {
    const { valoresDeCarrera } = await import("./carrera");
    const v = valoresDeCarrera({
      atleta_id: ATLETA,
      nombre: "Olímpico Bogotá",
      fecha: "2026-08-02",
      resultado: "02:31:05",
      posicion_categoria: 3,
      posicion_general: null,
      lugar: null,
      tipo: "Triatlón",
      segmentos: [{ segmento: "t1", tiempo: "00:01:25" }],
    });
    expect(v).toMatchObject({
      resultado: "2:31:05",
      posicion_categoria: "3",
      posicion_general: "",
      lugar: "",
      tipo: "Triatlón",
      segmento_t1: "1:25",
    });
    expect(validarCarrera(v).ok).toBe(true);
  });
});
