import { describe, expect, it } from "vitest";
import { ordenarSegmentos, segmentosDeTipo } from "./opciones";

describe("segmentos por tipo de carrera", () => {
  it("duatlón: running, ciclismo, running", () => {
    expect(segmentosDeTipo("Duatlón").map((s) => s.etiqueta)).toEqual(["Running 1", "Ciclismo", "Running 2"]);
    expect(segmentosDeTipo("Duatlón").map((s) => s.valor)).toEqual(["carrera_inicial", "bici", "carrera"]);
  });

  it("acuatlón: atletismo, natación, atletismo", () => {
    expect(segmentosDeTipo("Acuatlón").map((s) => s.etiqueta)).toEqual(["Atletismo 1", "Natación", "Atletismo 2"]);
  });

  it("los tipos sin segmentos no piden casillas", () => {
    expect(segmentosDeTipo("Running")).toEqual([]);
    expect(segmentosDeTipo(null)).toEqual([]);
  });

  it("ordena los guardados como se corren y con el nombre del tipo", () => {
    const guardados = [
      { segmento: "carrera", tiempo: "00:20:00" },
      { segmento: "bici", tiempo: "01:00:00" },
      { segmento: "carrera_inicial", tiempo: "00:18:00" },
    ];
    expect(ordenarSegmentos("Duatlón", guardados).map((s) => s.etiqueta)).toEqual(["Running 1", "Ciclismo", "Running 2"]);
  });

  it("los segmentos que no son del tipo van al final con su nombre general", () => {
    const guardados = [{ segmento: "t1" }, { segmento: "natacion" }];
    expect(ordenarSegmentos("Acuatlón", guardados).map((s) => s.etiqueta)).toEqual(["Natación", "T1"]);
  });
});
