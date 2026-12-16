import { describe, expect, it } from "vitest";
import { nombreCoincide } from "./borrado";

describe("nombreCoincide", () => {
  it("acepta el nombre con otras mayúsculas o espacios de más", () => {
    expect(nombreCoincide("  prueba   REGISTRO ", "Prueba Registro")).toBe(true);
  });

  it("rechaza un nombre distinto, incompleto o vacío", () => {
    expect(nombreCoincide("Prueba", "Prueba Registro")).toBe(false);
    expect(nombreCoincide("Juan Zea", "Juan Esteban Zea")).toBe(false);
    expect(nombreCoincide("", "")).toBe(false);
  });

  it("no ignora las tildes", () => {
    expect(nombreCoincide("Daniel Vasquez", "Daniel Vásquez")).toBe(false);
  });
});
