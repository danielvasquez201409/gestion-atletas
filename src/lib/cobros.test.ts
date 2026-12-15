import { describe, expect, it } from "vitest";
import {
  calcularEstadoCiclo,
  ciclosAMarcarEnPausa,
  ciclosQueFaltan,
  fechaDeCobroEnMes,
  fechasDeCobro,
  repartirPago,
  resumenCobros,
  siguientesFechasDeCobro,
  tarifaVigente,
} from "./cobros";

describe("fecha de cobro", () => {
  it("cae el mismo día del mes de la fecha base", () => {
    expect(fechaDeCobroEnMes("2026-03-14", 2026, 4)).toBe("2026-04-14");
    expect(fechaDeCobroEnMes("2026-03-14", 2027, 2)).toBe("2027-02-14");
  });

  it("C5: atleta que empezó el 31 cobra el último día de cada mes", () => {
    expect(fechasDeCobro("2026-01-31", "2026-06-30")).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
      "2026-05-31",
      "2026-06-30",
    ]);
  });

  it("los días 29 y 30 también pasan al último día de cada mes", () => {
    expect(fechaDeCobroEnMes("2026-04-30", 2026, 5)).toBe("2026-05-31");
    expect(fechaDeCobroEnMes("2026-01-29", 2026, 2)).toBe("2026-02-28");
    expect(fechaDeCobroEnMes("2026-01-29", 2026, 1)).toBe("2026-01-31");
  });

  it("febrero en año bisiesto", () => {
    expect(fechaDeCobroEnMes("2027-12-31", 2028, 2)).toBe("2028-02-29");
    expect(fechaDeCobroEnMes("2027-12-29", 2028, 2)).toBe("2028-02-29");
    expect(fechaDeCobroEnMes("2027-12-28", 2028, 2)).toBe("2028-02-28");
  });

  it("un pago tardío no corre las fechas siguientes", () => {
    // Las fechas solo dependen de la fecha base: pagar el 20 no cambia el cobro del 14.
    expect(siguientesFechasDeCobro("2026-01-14", "2026-03-14", 2)).toEqual(["2026-04-14", "2026-05-14"]);
  });

  it("las siguientes fechas saltan de año", () => {
    expect(siguientesFechasDeCobro("2026-01-31", "2026-11-30", 3)).toEqual(["2026-12-31", "2027-01-31", "2027-02-28"]);
  });
});

describe("tarifas", () => {
  const tarifas = [
    { valor_mensual: 350_000, vigente_desde: "2026-01-01" },
    { valor_mensual: 400_000, vigente_desde: "2026-07-01" },
  ];

  it("cada fecha toma la tarifa vigente", () => {
    expect(tarifaVigente(tarifas, "2026-06-30")).toBe(350_000);
    expect(tarifaVigente(tarifas, "2026-07-01")).toBe(400_000);
    expect(tarifaVigente(tarifas, "2025-12-31")).toBeNull();
  });
});

describe("generación de ciclos", () => {
  const base = {
    estado: "activo",
    fecha_base_cobro: "2026-01-15",
    tarifas: [{ valor_mensual: 350_000, vigente_desde: "2026-01-01" }],
    existentes: [] as string[],
  };

  it("crea los ciclos que faltan hasta el mes en curso, incluido el de este mes", () => {
    const r = ciclosQueFaltan({ ...base, hoy: "2026-04-03" });
    expect(r.map((c) => c.fecha_vencimiento)).toEqual(["2026-01-15", "2026-02-15", "2026-03-15", "2026-04-15"]);
    expect(r.every((c) => c.valor === 350_000)).toBe(true);
  });

  it("no duplica los que ya existen", () => {
    const r = ciclosQueFaltan({ ...base, hoy: "2026-04-03", existentes: ["2026-01-15", "2026-02-15", "2026-03-15"] });
    expect(r.map((c) => c.fecha_vencimiento)).toEqual(["2026-04-15"]);
    expect(ciclosQueFaltan({ ...base, hoy: "2026-04-03", existentes: r.map((c) => c.fecha_vencimiento).concat(["2026-01-15", "2026-02-15", "2026-03-15"]) })).toEqual([]);
  });

  it("solo para atletas activos", () => {
    expect(ciclosQueFaltan({ ...base, estado: "pausado", hoy: "2026-04-03" })).toEqual([]);
    expect(ciclosQueFaltan({ ...base, estado: "inactivo", hoy: "2026-04-03" })).toEqual([]);
  });

  it("cambio de tarifa a mitad de año: cada ciclo conserva el valor de su fecha", () => {
    const r = ciclosQueFaltan({
      ...base,
      hoy: "2026-08-10",
      tarifas: [
        { valor_mensual: 350_000, vigente_desde: "2026-01-01" },
        { valor_mensual: 400_000, vigente_desde: "2026-07-01" },
      ],
    });
    expect(r.map((c) => [c.fecha_vencimiento, c.valor])).toEqual([
      ["2026-01-15", 350_000],
      ["2026-02-15", 350_000],
      ["2026-03-15", 350_000],
      ["2026-04-15", 350_000],
      ["2026-05-15", 350_000],
      ["2026-06-15", 350_000],
      ["2026-07-15", 400_000],
      ["2026-08-15", 400_000],
    ]);
  });

  it("sin tarifa vigente no hay ciclo: los cobros arrancan con la primera tarifa", () => {
    const r = ciclosQueFaltan({
      ...base,
      fecha_base_cobro: "2024-05-15",
      hoy: "2026-04-03",
      tarifas: [{ valor_mensual: 350_000, vigente_desde: "2026-03-01" }],
    });
    expect(r.map((c) => c.fecha_vencimiento)).toEqual(["2026-03-15", "2026-04-15"]);
  });

  it("C5 en la generación: base el 31", () => {
    const r = ciclosQueFaltan({ ...base, fecha_base_cobro: "2027-12-31", hoy: "2028-03-01" });
    expect(r.map((c) => c.fecha_vencimiento)).toEqual(["2027-12-31", "2028-01-31", "2028-02-29", "2028-03-31"]);
  });
});

describe("estado de un ciclo", () => {
  const ciclo = { valor: 350_000, fecha_vencimiento: "2026-04-15" };

  it("pendiente sin pagos", () => {
    expect(calcularEstadoCiclo(ciclo, [])).toEqual({ estado: "pendiente", pagado: 0, saldo: 350_000 });
  });

  it("parcial con su saldo", () => {
    expect(calcularEstadoCiclo(ciclo, [{ monto: 150_000, fecha_pago: "2026-04-15" }])).toEqual({
      estado: "parcial",
      pagado: 150_000,
      saldo: 200_000,
    });
  });

  it("pagado si se completa en la fecha o después", () => {
    expect(calcularEstadoCiclo(ciclo, [{ monto: 350_000, fecha_pago: "2026-04-15" }]).estado).toBe("pagado");
    expect(calcularEstadoCiclo(ciclo, [{ monto: 350_000, fecha_pago: "2026-04-20" }]).estado).toBe("pagado");
  });

  it("pagado por adelantado si se completa antes del vencimiento", () => {
    expect(calcularEstadoCiclo(ciclo, [{ monto: 350_000, fecha_pago: "2026-04-14" }]).estado).toBe("pagado_adelantado");
  });

  it("varios abonos: cuenta la fecha en que se completó", () => {
    const antes = [
      { monto: 200_000, fecha_pago: "2026-04-01" },
      { monto: 150_000, fecha_pago: "2026-04-10" },
    ];
    expect(calcularEstadoCiclo(ciclo, antes)).toEqual({ estado: "pagado_adelantado", pagado: 350_000, saldo: 0 });
    const tarde = [
      { monto: 200_000, fecha_pago: "2026-04-01" },
      { monto: 150_000, fecha_pago: "2026-04-30" },
    ];
    expect(calcularEstadoCiclo(ciclo, tarde).estado).toBe("pagado");
  });
});

describe("repartir un pago", () => {
  it("C6: un pago que cubre tres ciclos completos", () => {
    const r = repartirPago(1_050_000, [
      { id: "ene", saldo: 350_000 },
      { id: "feb", saldo: 350_000 },
      { id: "mar", saldo: 350_000 },
    ]);
    expect(r).toEqual({
      asignaciones: [
        { ciclo_id: "ene", monto: 350_000 },
        { ciclo_id: "feb", monto: 350_000 },
        { ciclo_id: "mar", monto: 350_000 },
      ],
      sobrante: 0,
    });
    // Pagados el 2 de enero, antes de cada vencimiento: los tres quedan pagados por adelantado.
    const estados = ["2026-01-15", "2026-02-15", "2026-03-15"].map(
      (fecha_vencimiento) =>
        calcularEstadoCiclo({ valor: 350_000, fecha_vencimiento }, [{ monto: 350_000, fecha_pago: "2026-01-02" }]).estado,
    );
    expect(estados).toEqual(["pagado_adelantado", "pagado_adelantado", "pagado_adelantado"]);
  });

  it("pago parcial: llena en orden y el último queda parcial", () => {
    expect(
      repartirPago(500_000, [
        { id: "a", saldo: 350_000 },
        { id: "b", saldo: 350_000 },
      ]),
    ).toEqual({
      asignaciones: [
        { ciclo_id: "a", monto: 350_000 },
        { ciclo_id: "b", monto: 150_000 },
      ],
      sobrante: 0,
    });
  });

  it("el dinero que sobra no se guarda como saldo a favor", () => {
    const r = repartirPago(400_000, [{ id: "a", saldo: 350_000 }]);
    expect(r.asignaciones).toEqual([{ ciclo_id: "a", monto: 350_000 }]);
    expect(r.sobrante).toBe(50_000);
  });

  it("no asigna a ciclos ya cubiertos", () => {
    const r = repartirPago(100_000, [
      { id: "pagado", saldo: 0 },
      { id: "b", saldo: 350_000 },
    ]);
    expect(r.asignaciones).toEqual([{ ciclo_id: "b", monto: 100_000 }]);
  });
});

describe("pausa y reanudación", () => {
  const ciclos = [
    { id: "feb", fecha_vencimiento: "2026-02-15" },
    { id: "mar", fecha_vencimiento: "2026-03-15" },
    { id: "abr", fecha_vencimiento: "2026-04-15" },
  ];

  it("al pausar se marcan en pausa los ciclos del mes de la pausa y siguientes", () => {
    expect(ciclosAMarcarEnPausa(ciclos, "2026-03-20")).toEqual(["mar", "abr"]);
    expect(ciclosAMarcarEnPausa(ciclos, "2026-03-02")).toEqual(["mar", "abr"]);
  });

  it("pausado no genera; al reanudar los ciclos siguen la nueva fecha base", () => {
    const tarifas = [{ valor_mensual: 350_000, vigente_desde: "2026-01-01" }];
    const existentes = ["2026-01-15", "2026-02-15", "2026-03-15"];
    expect(ciclosQueFaltan({ estado: "pausado", fecha_base_cobro: "2026-01-15", tarifas, existentes, hoy: "2026-05-10" })).toEqual([]);
    // Reanuda el 10 de junio con nueva fecha de cobro el 10.
    const r = ciclosQueFaltan({ estado: "activo", fecha_base_cobro: "2026-06-10", tarifas, existentes, hoy: "2026-07-01" });
    expect(r.map((c) => c.fecha_vencimiento)).toEqual(["2026-06-10", "2026-07-10"]);
  });
});

describe("resumen de cobros", () => {
  const hoy = "2026-04-10";
  const ciclos = [
    { id: "1", atleta_id: "a", fecha_vencimiento: "2026-03-20", valor: 350_000, saldo: 350_000, estado: "pendiente", en_pausa: false },
    { id: "2", atleta_id: "b", fecha_vencimiento: "2026-04-05", valor: 300_000, saldo: 100_000, estado: "parcial", en_pausa: false },
    { id: "3", atleta_id: "c", fecha_vencimiento: "2026-04-15", valor: 400_000, saldo: 400_000, estado: "pendiente", en_pausa: false },
    { id: "4", atleta_id: "d", fecha_vencimiento: "2026-04-17", valor: 250_000, saldo: 250_000, estado: "pendiente", en_pausa: false },
    { id: "5", atleta_id: "e", fecha_vencimiento: "2026-04-18", valor: 250_000, saldo: 250_000, estado: "pendiente", en_pausa: false },
    { id: "6", atleta_id: "f", fecha_vencimiento: "2026-04-12", valor: 200_000, saldo: 0, estado: "pagado_adelantado", en_pausa: false },
    { id: "7", atleta_id: "g", fecha_vencimiento: "2026-03-01", valor: 200_000, saldo: 200_000, estado: "pendiente", en_pausa: true },
  ];
  const pagos = [
    { monto: 200_000, fecha: "2026-04-02" },
    { monto: 200_000, fecha: "2026-03-30" },
  ];

  it("vencen en los próximos 7 días", () => {
    expect(resumenCobros(ciclos, pagos, hoy).porVencer.map((c) => c.id)).toEqual(["3", "4"]);
  });

  it("atrasados con días de atraso y valor adeudado; los en pausa no salen", () => {
    const { atrasados } = resumenCobros(ciclos, pagos, hoy);
    expect(atrasados.map((c) => [c.id, c.diasAtraso, c.saldo])).toEqual([
      ["1", 21, 350_000],
      ["2", 5, 100_000],
    ]);
  });

  it("esperado frente a recibido en el mes", () => {
    const { mes } = resumenCobros(ciclos, pagos, hoy);
    expect(mes).toEqual({ esperado: 300_000 + 400_000 + 250_000 + 250_000 + 200_000, recibido: 200_000 });
  });
});

describe("saldo que se muestra", () => {
  it("resta lo pagado y respeta un ciclo marcado pagado a mano", async () => {
    const { saldoDeCiclo } = await import("./cobros");
    expect(saldoDeCiclo({ valor: 350_000, estado: "parcial" }, 150_000)).toBe(200_000);
    expect(saldoDeCiclo({ valor: 350_000, estado: "pagado" }, 0)).toBe(0);
    expect(saldoDeCiclo({ valor: 350_000, estado: "pendiente" }, 0)).toBe(350_000);
  });
});

describe("día de cobro en palabras", () => {
  it("describe el día o el último día del mes", async () => {
    const { describirDiaDeCobro } = await import("./cobros");
    expect(describirDiaDeCobro("2026-12-14")).toBe("el día 14 de cada mes");
    expect(describirDiaDeCobro("2026-12-30")).toBe("el último día de cada mes");
  });
});
