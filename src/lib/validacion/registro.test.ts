import { describe, expect, it } from "vitest";
import { leerRespuestas, respuestasAValores, validarRegistro } from "./registro";
import { validarAtleta, validarMedidasIniciales } from "./atleta";

const BASE = {
  nombre: "  Juan Esteban Zea  ",
  celular: "3001234567",
  correo: "",
  fecha_nacimiento: "1976-05-10",
  sexo: "masculino",
  eps: "Sura",
  emergencia_nombre: "Margarita",
  emergencia_telefono: "3120000000",
  disciplina: "Triatlón",
  lesiones: "Tendón del hombro",
  salud: "",
  disponibilidad: "Descansa jueves",
  objetivo: "",
  autorizacion: "on",
};

describe("registro del atleta", () => {
  it("acepta un registro completo y limpia espacios", () => {
    const r = validarRegistro({ ...BASE, medida_ftp: "203", medida_ritmo_umbral_carrera: "4:50" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.datos.nombre).toBe("Juan Esteban Zea");
    expect(r.datos.correo).toBeNull();
    expect(r.datos.medidas).toEqual({ ftp: "203", ritmo_umbral_carrera: "4:50" });
    expect(r.datos.autorizacion).toBe(true);
  });

  it("exige la autorización, también cuando la casilla no se envía", () => {
    const vacia = validarRegistro({ ...BASE, autorizacion: "" });
    expect(vacia.ok).toBe(false);
    if (!vacia.ok) expect(vacia.errores.autorizacion).toMatch(/autorización/);

    const sinCasilla = Object.fromEntries(Object.entries(BASE).filter(([clave]) => clave !== "autorizacion"));
    const ausente = validarRegistro(sinCasilla);
    expect(ausente.ok).toBe(false);
    if (!ausente.ok) expect(ausente.errores.autorizacion).toMatch(/autorización/);
  });

  it("exige nombre, celular, nacimiento y contacto de emergencia", () => {
    const r = validarRegistro({ autorizacion: "on" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(Object.keys(r.errores)).toEqual(
        expect.arrayContaining(["nombre", "celular", "fecha_nacimiento", "emergencia_nombre", "emergencia_telefono"]),
      );
    }
  });

  it("rechaza medidas fuera de rango, correo y opciones inválidas", () => {
    const r = validarRegistro({ ...BASE, medida_ftp: "5000", correo: "no-es-correo", sexo: "x", disciplina: "Golf" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(["correo", "disciplina", "medida_ftp", "sexo"]);
  });
});

describe("respuestas guardadas", () => {
  it("ignora lo inesperado de una respuesta manipulada", () => {
    const r = leerRespuestas({ nombre: 42, correo: "a@b.co", medidas: { ftp: "250", inventada: "1" }, extra: "x" });
    expect(r.nombre).toBeUndefined();
    expect(r.correo).toBe("a@b.co");
    expect(r.medidas).toEqual({ ftp: "250" });
    expect(leerRespuestas("texto")).toEqual({});
    expect(leerRespuestas(null)).toEqual({});
  });

  it("una respuesta antigua con FC general la pasa a bici y a trote", () => {
    const r = leerRespuestas({ medidas: { fc_max: "188", fc_umbral: "170", fc_umbral_trote: "172" } });
    expect(r.medidas).toEqual({ fc_max_bici: "188", fc_max_trote: "188", fc_umbral_bici: "170", fc_umbral_trote: "172" });
  });

  it("llena el formulario de nuevo atleta y pasa su validación", () => {
    const registro = validarRegistro({ ...BASE, medida_peso: "72,5", medida_fc_max_trote: "181" });
    if (!registro.ok) throw new Error("registro inválido");
    const guardado = leerRespuestas(JSON.parse(JSON.stringify(registro.datos)));
    const valores = respuestasAValores(guardado, "2026-12-16", "2026-12-16");

    expect(valores.contacto).toBe("3001234567");
    expect(valores.autorizacion_datos).toBe("on");
    expect(valores.fecha_autorizacion).toBe("2026-12-16");
    expect(valores.notas).toBe("Lesiones: Tendón del hombro\n\nDisponibilidad: Descansa jueves");
    expect(validarAtleta(valores).ok).toBe(true);
    const medidas = validarMedidasIniciales(valores);
    expect(medidas.ok && medidas.datos.map((m) => m.tipo).sort()).toEqual(["fc_max_trote", "peso"]);
  });

  it("sin autorización guardada no marca la autorización", () => {
    const valores = respuestasAValores({ nombre: "X" }, "2026-12-16", "2026-12-16");
    expect(valores.autorizacion_datos).toBeUndefined();
  });
});
