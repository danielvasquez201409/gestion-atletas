import { describe, expect, it } from "vitest";
import { formatearCOP, leerMontoCOP } from "./moneda";

describe("formatearCOP", () => {
  it("usa puntos de miles y no muestra decimales", () => {
    const texto = formatearCOP(350000).replace(/ /g, " ");
    expect(texto).toBe("$ 350.000");
  });
});

describe("leerMontoCOP", () => {
  it("acepta distintas formas de escribir el monto", () => {
    expect(leerMontoCOP("350000")).toBe(350000);
    expect(leerMontoCOP("350.000")).toBe(350000);
    expect(leerMontoCOP("$ 350.000")).toBe(350000);
  });

  it("rechaza textos que no son montos", () => {
    expect(leerMontoCOP("")).toBeNull();
    expect(leerMontoCOP("abc")).toBeNull();
    expect(leerMontoCOP("350000,50")).toBeNull();
    expect(leerMontoCOP("-5000")).toBeNull();
  });
});
