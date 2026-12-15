import { describe, expect, it } from "vitest";
import { formatearSemana, lunesDeLaSemana } from "./fechas";
import {
  atletasSinFila,
  cambioDeCasilla,
  esPendiente,
  resumenSemana,
  semanaAnterior,
  semanaPedida,
  semanaSiguiente,
} from "./semanas";

const atletas = [
  { id: "a", estado: "activo" },
  { id: "b", estado: "activo" },
  { id: "p", estado: "pausado" },
  { id: "i", estado: "inactivo" },
];

describe("filas que faltan", () => {
  it("solo los activos sin fila", () => {
    expect(atletasSinFila(atletas, [])).toEqual(["a", "b"]);
    expect(atletasSinFila(atletas, ["a"])).toEqual(["b"]);
  });

  it("repetir el proceso no crea duplicados", () => {
    const primera = atletasSinFila(atletas, []);
    expect(atletasSinFila(atletas, primera)).toEqual([]);
  });

  it("pausado e inactivo no generan fila", () => {
    expect(atletasSinFila([{ id: "p", estado: "pausado" }, { id: "i", estado: "inactivo" }], [])).toEqual([]);
  });

  it("un atleta reanudado a mitad de semana recibe fila esa misma semana", () => {
    const lunes = lunesDeLaSemana("2026-12-17"); // jueves
    const filas = new Map([[lunes, ["a", "b"]]]);
    const reanudado = [...atletas.filter((a) => a.id !== "p"), { id: "p", estado: "activo" }];
    expect(lunesDeLaSemana("2026-12-17")).toBe("2026-12-14");
    expect(atletasSinFila(reanudado, filas.get(lunes)!)).toEqual(["p"]);
  });
});

describe("cambio de semana", () => {
  it("domingo sigue en la semana; lunes empieza otra", () => {
    expect(lunesDeLaSemana("2026-12-20")).toBe("2026-12-14");
    expect(lunesDeLaSemana("2026-12-21")).toBe("2026-12-21");
  });

  it("cruza de año", () => {
    expect(lunesDeLaSemana("2027-01-01")).toBe("2026-12-28");
    expect(semanaSiguiente("2026-12-28")).toBe("2027-01-04");
    expect(semanaAnterior("2027-01-04")).toBe("2026-12-28");
  });

  it("la semana pedida se lleva al lunes y no pasa de la actual", () => {
    expect(semanaPedida(undefined, "2026-12-17")).toBe("2026-12-14");
    expect(semanaPedida("2026-12-09", "2026-12-17")).toBe("2026-12-07");
    expect(semanaPedida("2027-02-01", "2026-12-17")).toBe("2026-12-14");
    expect(semanaPedida("basura", "2026-12-17")).toBe("2026-12-14");
  });

  it("muestra la semana de forma corta", () => {
    expect(formatearSemana("2026-12-14")).toBe("14 – 20 de dic");
    expect(formatearSemana("2026-12-28")).toBe("28 de dic – 3 de ene");
  });
});

describe("casillas", () => {
  it("al marcar guarda la fecha y al desmarcar la borra", () => {
    expect(cambioDeCasilla("analizada", true, "2026-12-15")).toEqual({ analizada: true, fecha_analisis: "2026-12-15" });
    expect(cambioDeCasilla("planeada", false, "2026-12-15")).toEqual({ planeada: false, fecha_plan: null });
  });

  it("resume y detecta pendientes", () => {
    const filas = [
      { analizada: true, planeada: true },
      { analizada: true, planeada: false },
      { analizada: false, planeada: false },
    ];
    expect(filas.map(esPendiente)).toEqual([false, true, true]);
    expect(resumenSemana(filas)).toEqual({ total: 3, analizadas: 2, planeadas: 1, pendientes: 2 });
  });
});
