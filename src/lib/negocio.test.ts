import { describe, expect, it } from "vitest";
import {
  escalaDelGrafico,
  ingresosPorMes,
  inicioDelPeriodo,
  mesesEntre,
  movimientoPorMes,
  resumenAtletas,
  ultimosMeses,
  type AtletaNegocio,
} from "./negocio";

describe("ultimosMeses", () => {
  it("devuelve 12 meses que cruzan el cambio de año, del más viejo al más nuevo", () => {
    const meses = ultimosMeses("2026-12-15");
    expect(meses).toHaveLength(12);
    expect(meses[0]).toBe("2026-01");
    expect(meses[11]).toBe("2026-12");
    expect(ultimosMeses("2026-02-10", 4)).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
    expect(inicioDelPeriodo(ultimosMeses("2026-02-10", 4))).toBe("2025-11-01");
  });
});

describe("ingresosPorMes", () => {
  const meses = ["2026-11", "2026-12"];

  it("suma lo recibido por fecha de pago y lo esperado por vencimiento", () => {
    const pagos = [
      { fecha: "2026-11-03", monto: 200_000 },
      { fecha: "2026-11-20", monto: 150_000 },
      { fecha: "2026-12-01", monto: 200_000 },
      { fecha: "2026-10-30", monto: 999 }, // fuera del periodo
    ];
    const ciclos = [
      { fecha_vencimiento: "2026-11-05", valor: 200_000, en_pausa: false },
      { fecha_vencimiento: "2026-11-15", valor: 150_000, en_pausa: false },
      { fecha_vencimiento: "2026-12-05", valor: 200_000, en_pausa: false },
      { fecha_vencimiento: "2026-12-15", valor: 150_000, en_pausa: true }, // en pausa: no se esperaba
    ];
    expect(ingresosPorMes(meses, pagos, ciclos)).toEqual([
      { mes: "2026-11", recibido: 350_000, esperado: 350_000 },
      { mes: "2026-12", recibido: 200_000, esperado: 200_000 },
    ]);
  });

  it("deja en cero los meses sin movimiento", () => {
    expect(ingresosPorMes(meses, [], [])).toEqual([
      { mes: "2026-11", recibido: 0, esperado: 0 },
      { mes: "2026-12", recibido: 0, esperado: 0 },
    ]);
  });
});

describe("movimiento y resumen de atletas", () => {
  const atletas: AtletaNegocio[] = [
    { fecha_inicio: "2026-01-10", estado: "activo", fecha_baja: null },
    { fecha_inicio: "2026-11-02", estado: "activo", fecha_baja: null },
    { fecha_inicio: "2026-06-01", estado: "pausado", fecha_baja: null },
    { fecha_inicio: "2026-03-01", estado: "inactivo", fecha_baja: "2026-12-01" },
    { fecha_inicio: "2025-05-01", estado: "inactivo", fecha_baja: "2025-08-01" }, // salió antes del periodo
  ];

  it("cuenta altas por fecha de inicio y bajas por fecha de salida", () => {
    const mov = movimientoPorMes(["2026-11", "2026-12"], atletas);
    expect(mov).toEqual([
      { mes: "2026-11", altas: 1, bajas: 0 },
      { mes: "2026-12", altas: 0, bajas: 1 },
    ]);
  });

  it("resume estados y permanencia promedio en meses", () => {
    const r = resumenAtletas(atletas, "2026-12-15");
    expect(r.activos).toBe(2);
    expect(r.pausados).toBe(1);
    expect(r.inactivos).toBe(2);
    // Actuales: 11,1 + 1,4 + 6,5 meses -> 6,3
    expect(r.permanenciaActuales).toBe(6.3);
    // Salieron: 9 meses (mar–dic) y 3 meses (may–ago) -> 6
    expect(r.permanenciaSalieron).toBe(6);
  });

  it("sin atletas no inventa promedios", () => {
    const r = resumenAtletas([], "2026-12-15");
    expect(r.permanenciaActuales).toBeNull();
    expect(r.permanenciaSalieron).toBeNull();
  });

  it("mide meses entre fechas con un decimal", () => {
    expect(mesesEntre("2026-01-01", "2026-07-01")).toBe(5.9);
    expect(mesesEntre("2026-12-15", "2026-12-01")).toBe(0);
  });
});

describe("escalaDelGrafico", () => {
  it("elige pasos redondos que cubren el máximo", () => {
    expect(escalaDelGrafico(1_400_000)).toEqual([0, 500_000, 1_000_000, 1_500_000]);
    expect(escalaDelGrafico(2_900_000)).toEqual([0, 1_000_000, 2_000_000, 3_000_000]);
    expect(escalaDelGrafico(600_000)).toEqual([0, 200_000, 400_000, 600_000]);
    expect(escalaDelGrafico(0)).toEqual([0]);
  });
});
