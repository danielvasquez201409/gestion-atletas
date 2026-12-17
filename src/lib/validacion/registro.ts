import { z } from "zod";
import { FC_ANTERIOR, TIPOS_MEDIDA, leerMedida, type TipoMedida } from "@/lib/medidas";
import { DISCIPLINAS, SEXOS } from "@/lib/opciones";
import { partesFecha } from "@/lib/fechas";
import { erroresDe, textoONulo } from "./formulario";
import type { ResultadoValidacion } from "./atleta";

/**
 * Formulario de registro que llena el atleta desde su enlace personal.
 * Lo que se guarda (respuestas) se vuelve a validar cuando el entrenador lo acepta.
 */

/** Versión del texto de autorización que el atleta aceptó (se guarda con la respuesta). */
export const VERSION_AUTORIZACION = "1";

export const TEXTO_AUTORIZACION =
  "Autorizo a mi entrenador a recolectar, guardar y usar los datos personales y de salud que " +
  "entrego en este formulario y los que se generen durante el entrenamiento (mediciones, " +
  "resultados, lesiones y pagos), con el único fin de planear, hacer seguimiento a mi " +
  "entrenamiento y administrar el servicio, conforme a la Ley 1581 de 2012. Sé que puedo " +
  "consultar, corregir o pedir que se borren mis datos cuando quiera.";

export const CAMPOS_TEXTO_LARGO = ["lesiones", "salud", "disponibilidad", "objetivo"] as const;

const fechaValida = (fecha: string) => {
  try {
    partesFecha(fecha);
    return true;
  } catch {
    return false;
  }
};

const obligatorio = (mensaje: string, maximo: number) =>
  z.string({ error: mensaje }).trim().min(1, mensaje).max(maximo, `Máximo ${maximo} caracteres.`);

const opcional = (maximo: number) =>
  z
    .string()
    .max(maximo, `Máximo ${maximo} caracteres.`)
    .optional()
    .transform((v) => textoONulo(v));

const enLista = (lista: readonly string[]) =>
  z
    .string()
    .optional()
    .transform((v) => textoONulo(v))
    .refine((v) => v === null || lista.includes(v), "Opción inválida.");

export const esquemaRegistro = z.object({
  nombre: obligatorio("Escribe tu nombre completo.", 120),
  celular: obligatorio("Escribe tu celular.", 30),
  correo: opcional(120).refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Correo inválido."),
  fecha_nacimiento: z
    .string({ error: "Indica tu fecha de nacimiento." })
    .trim()
    .min(1, "Indica tu fecha de nacimiento.")
    .refine(fechaValida, "Fecha inválida."),
  sexo: enLista(SEXOS.map((s) => s.valor)),
  eps: opcional(100),
  emergencia_nombre: obligatorio("Escribe el nombre de tu contacto de emergencia.", 120),
  emergencia_telefono: obligatorio("Escribe el teléfono de tu contacto de emergencia.", 30),
  disciplina: enLista(DISCIPLINAS),
  lesiones: opcional(1000),
  salud: opcional(1000),
  disponibilidad: opcional(1000),
  objetivo: opcional(1000),
  // Una casilla sin marcar no se envía: el campo falta. Por eso no es z.string().optional(),
  // que dejaría pasar la ausencia sin revisar.
  autorizacion: z.unknown().refine((v) => v === "on" || v === "true", "Para continuar debes aceptar la autorización."),
});

export type RespuestasRegistro = Omit<z.output<typeof esquemaRegistro>, "autorizacion"> & {
  /** Medidas como las escribió el atleta (texto), solo las que llenó. */
  medidas: Partial<Record<TipoMedida, string>>;
  autorizacion: true;
  autorizacion_version: string;
};

/** Valida el formulario del atleta. Las medidas van en campos "medida_<tipo>" y son opcionales. */
export function validarRegistro(valores: Record<string, string>): ResultadoValidacion<RespuestasRegistro> {
  const errores: Record<string, string> = {};
  const r = esquemaRegistro.safeParse(valores);
  if (!r.success) Object.assign(errores, erroresDe(r.error));

  const medidas: Partial<Record<TipoMedida, string>> = {};
  for (const tipo of TIPOS_MEDIDA) {
    const texto = (valores[`medida_${tipo}`] ?? "").trim();
    if (!texto) continue;
    const m = leerMedida(tipo, texto);
    if (m.ok) medidas[tipo] = texto;
    else errores[`medida_${tipo}`] = m.error;
  }

  if (!r.success || Object.keys(errores).length) return { ok: false, errores };
  return {
    ok: true,
    datos: { ...r.data, medidas, autorizacion: true, autorizacion_version: VERSION_AUTORIZACION },
  };
}

/**
 * Lee las respuestas guardadas en la base. Vienen de un formulario público, así que
 * se toman solo los textos esperados y con su largo máximo; lo demás se ignora.
 */
export function leerRespuestas(json: unknown): Partial<RespuestasRegistro> {
  if (!json || typeof json !== "object" || Array.isArray(json)) return {};
  const fuente = json as Record<string, unknown>;
  const texto = (clave: string, maximo = 1000) =>
    typeof fuente[clave] === "string" ? (fuente[clave] as string).slice(0, maximo) : null;

  const medidas: Partial<Record<TipoMedida, string>> = {};
  const fuenteMedidas = fuente.medidas;
  if (fuenteMedidas && typeof fuenteMedidas === "object" && !Array.isArray(fuenteMedidas)) {
    for (const tipo of TIPOS_MEDIDA) {
      const valor = (fuenteMedidas as Record<string, unknown>)[tipo];
      if (typeof valor === "string") medidas[tipo] = valor.slice(0, 20);
    }
    // Registros respondidos antes de separar la FC por deporte: el valor va a los dos.
    for (const [anterior, nuevos] of Object.entries(FC_ANTERIOR)) {
      const valor = (fuenteMedidas as Record<string, unknown>)[anterior];
      if (typeof valor !== "string") continue;
      for (const tipo of nuevos) medidas[tipo] ??= valor.slice(0, 20);
    }
  }

  return {
    nombre: texto("nombre", 120) ?? undefined,
    celular: texto("celular", 30) ?? undefined,
    correo: texto("correo", 120),
    fecha_nacimiento: texto("fecha_nacimiento", 10) ?? undefined,
    sexo: texto("sexo", 20),
    eps: texto("eps", 100),
    emergencia_nombre: texto("emergencia_nombre", 120) ?? undefined,
    emergencia_telefono: texto("emergencia_telefono", 30) ?? undefined,
    disciplina: texto("disciplina", 30),
    lesiones: texto("lesiones"),
    salud: texto("salud"),
    disponibilidad: texto("disponibilidad"),
    objetivo: texto("objetivo"),
    medidas,
    autorizacion: fuente.autorizacion === true ? true : undefined,
    autorizacion_version: texto("autorizacion_version", 10) ?? undefined,
  };
}

/**
 * Convierte las respuestas en los valores del formulario "Nuevo atleta", para que el
 * entrenador las revise y corrija antes de crear la ficha.
 */
export function respuestasAValores(
  r: Partial<RespuestasRegistro>,
  fechaRespuesta: string,
  hoy: string,
): Record<string, string> {
  const notas = [
    ["Lesiones", r.lesiones],
    ["Salud y exámenes médicos", r.salud],
    ["Disponibilidad", r.disponibilidad],
    ["Objetivo", r.objetivo],
  ]
    .filter(([, texto]) => texto)
    .map(([titulo, texto]) => `${titulo}: ${texto}`)
    .join("\n\n");

  const valores: Record<string, string> = {
    nombre: r.nombre ?? "",
    contacto: [r.celular, r.correo].filter(Boolean).join(" · "),
    fecha_nacimiento: r.fecha_nacimiento ?? "",
    sexo: r.sexo ?? "",
    eps: r.eps ?? "",
    contacto_emergencia_nombre: r.emergencia_nombre ?? "",
    contacto_emergencia_telefono: r.emergencia_telefono ?? "",
    disciplina_principal: r.disciplina ?? "",
    fecha_inicio: hoy,
    notas,
  };
  if (r.autorizacion) {
    valores.autorizacion_datos = "on";
    valores.fecha_autorizacion = fechaRespuesta;
  }
  for (const [tipo, texto] of Object.entries(r.medidas ?? {})) {
    if (texto) valores[`medida_${tipo}`] = texto;
  }
  return valores;
}
