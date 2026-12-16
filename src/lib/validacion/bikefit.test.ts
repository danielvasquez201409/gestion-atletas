import { describe, expect, it } from "vitest";
import { RANGOS_INICIALES } from "@/lib/bikefit";
import { esquemaRangos, leerRangos, rutaFotoValida, validarAnalisis } from "./bikefit";

const A = "11111111-2222-3333-4444-555555555555";

describe("rangos", () => {
  it("acepta los rangos de partida", () => {
    expect(esquemaRangos.safeParse(RANGOS_INICIALES).success).toBe(true);
  });
  it("rechaza mínimo mayor que máximo", () => {
    const malo = structuredClone(RANGOS_INICIALES);
    malo.ruta.tronco = { min: 50, max: 40 };
    expect(esquemaRangos.safeParse(malo).success).toBe(false);
  });
  it("sin rangos guardados usa los de partida", () => {
    expect(leerRangos(null)).toEqual(RANGOS_INICIALES);
  });
});

describe("análisis", () => {
  it("acepta un análisis frontal y rechaza basura", () => {
    expect(validarAnalisis({ version: 1, vista: "frontal", resumen: { izquierda: null, derecha: null, diferencia: null } })).not.toBeNull();
    expect(validarAnalisis({ vista: "lateral" })).toBeNull();
  });
});

describe("rutas de fotos", () => {
  it("solo dentro de la carpeta del atleta", () => {
    expect(rutaFotoValida(`${A}/${A}/1.jpg`, A)).toBe(true);
    expect(rutaFotoValida(`otro/${A}/1.jpg`, A)).toBe(false);
    expect(rutaFotoValida(`${A}/${A}/4.jpg`, A)).toBe(false);
    expect(rutaFotoValida(`${A}/../x/1.jpg`, A)).toBe(false);
  });
});
