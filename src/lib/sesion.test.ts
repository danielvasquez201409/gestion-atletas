import { describe, expect, it } from "vitest";
import { MS_INACTIVIDAD, sesionVencidaPorInactividad } from "./sesion";

describe("sesionVencidaPorInactividad", () => {
  const ahora = 1_800_000_000_000;

  it("no vence sin marca de actividad", () => {
    expect(sesionVencidaPorInactividad(null, ahora)).toBe(false);
  });

  it("no vence justo en el límite de 30 minutos", () => {
    expect(sesionVencidaPorInactividad(ahora - MS_INACTIVIDAD, ahora)).toBe(false);
  });

  it("vence pasado el límite", () => {
    expect(sesionVencidaPorInactividad(ahora - MS_INACTIVIDAD - 1, ahora)).toBe(true);
  });

  it("no vence con actividad reciente", () => {
    expect(sesionVencidaPorInactividad(ahora - 60_000, ahora)).toBe(false);
  });
});
