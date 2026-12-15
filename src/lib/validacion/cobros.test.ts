import { describe, expect, it } from "vitest";
import { validarCon } from "./atleta";
import { esquemaCiclo, esquemaPago, esquemaReanudar, esquemaTarifa } from "./cobros";

describe("validación de cobros", () => {
  it("tarifa con monto en formato colombiano", () => {
    expect(validarCon(esquemaTarifa, { valor_mensual: "$ 350.000", vigente_desde: "2026-12-01" })).toEqual({
      ok: true,
      datos: { valor_mensual: 350_000, vigente_desde: "2026-12-01" },
    });
    const r = validarCon(esquemaTarifa, { valor_mensual: "0", vigente_desde: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errores.valor_mensual).toContain("valor mensual");
      expect(r.errores.vigente_desde).toBeDefined();
    }
  });

  it("pago: monto mayor que 0 y campos opcionales en null", () => {
    expect(validarCon(esquemaPago, { fecha: "2026-12-15", monto: "700.000", medio: "", nota: "" })).toEqual({
      ok: true,
      datos: { fecha: "2026-12-15", monto: 700_000, medio: null, nota: null },
    });
    expect(validarCon(esquemaPago, { fecha: "2026-12-15", monto: "350,5" }).ok).toBe(false);
  });

  it("ciclo editado a mano: valor 0 permitido y estado válido", () => {
    expect(validarCon(esquemaCiclo, { valor: "0", estado: "pagado" }).ok).toBe(true);
    expect(validarCon(esquemaCiclo, { valor: "350000", estado: "regalado" }).ok).toBe(false);
  });

  it("reanudar exige las dos fechas", () => {
    expect(validarCon(esquemaReanudar, { fecha_reanudacion: "2026-12-15", nueva_fecha_cobro: "" }).ok).toBe(false);
  });
});
