import { describe, expect, it } from "vitest";
import {
  calcularEdad,
  diasDelMes,
  diferenciaEnDias,
  domingoDeLaSemana,
  formatearFechaLarga,
  hoyEnColombia,
  lunesDeLaSemana,
  partesFecha,
  sumarDias,
  ultimoDiaDelMes,
} from "./fechas";

describe("hoyEnColombia", () => {
  it("usa la hora de Colombia, no la UTC", () => {
    // 15 dic 2026 03:00 UTC = 14 dic 2026 22:00 en Bogotá
    expect(hoyEnColombia(new Date("2026-12-15T03:00:00Z"))).toBe("2026-12-14");
    // 15 dic 2026 05:00 UTC = 15 dic 2026 00:00 en Bogotá
    expect(hoyEnColombia(new Date("2026-12-15T05:00:00Z"))).toBe("2026-12-15");
  });
});

describe("días del mes", () => {
  it("conoce febrero en años bisiestos y normales", () => {
    expect(diasDelMes(2028, 2)).toBe(29);
    expect(diasDelMes(2027, 2)).toBe(28);
    expect(diasDelMes(2100, 2)).toBe(28);
    expect(diasDelMes(2000, 2)).toBe(29);
  });

  it("da el último día de cada mes", () => {
    expect(ultimoDiaDelMes(2027, 2)).toBe("2027-02-28");
    expect(ultimoDiaDelMes(2027, 4)).toBe("2027-04-30");
    expect(ultimoDiaDelMes(2026, 12)).toBe("2026-12-31");
  });
});

describe("semanas de lunes a domingo", () => {
  it("encuentra el lunes desde cualquier día", () => {
    expect(lunesDeLaSemana("2026-12-14")).toBe("2026-12-14"); // lunes
    expect(lunesDeLaSemana("2026-12-17")).toBe("2026-12-14"); // jueves
    expect(lunesDeLaSemana("2026-12-20")).toBe("2026-12-14"); // domingo
    expect(lunesDeLaSemana("2027-01-01")).toBe("2026-12-28"); // cruza de año
  });

  it("encuentra el domingo de cierre", () => {
    expect(domingoDeLaSemana("2026-12-14")).toBe("2026-12-20");
  });
});

describe("aritmética de fechas", () => {
  it("suma y resta días cruzando meses y años", () => {
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(sumarDias("2028-03-01", -1)).toBe("2028-02-29");
  });

  it("calcula días de diferencia", () => {
    expect(diferenciaEnDias("2026-12-01", "2026-12-14")).toBe(13);
    expect(diferenciaEnDias("2026-12-14", "2026-12-01")).toBe(-13);
  });
});

describe("calcularEdad", () => {
  it("cuenta años cumplidos", () => {
    expect(calcularEdad("1990-12-14", "2026-12-14")).toBe(36);
    expect(calcularEdad("1990-12-15", "2026-12-14")).toBe(35);
    expect(calcularEdad("2000-02-29", "2027-02-28")).toBe(26);
  });
});

describe("validación y formato", () => {
  it("rechaza fechas inválidas", () => {
    expect(() => partesFecha("2027-02-29")).toThrow();
    expect(() => partesFecha("14/12/2026")).toThrow();
  });

  it("formatea en español", () => {
    expect(formatearFechaLarga("2026-12-14")).toBe("14 de diciembre de 2026");
  });
});
