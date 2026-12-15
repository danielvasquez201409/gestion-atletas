import { z } from "zod";
import { TIPOS_MEDIDA, leerMedida, leerRitmo, type TipoMedida } from "@/lib/medidas";
import { validarTestCss } from "@/lib/zonas";
import { ESTADOS_LESION, SEXOS } from "@/lib/opciones";
import { partesFecha } from "@/lib/fechas";
import { erroresDe, textoONulo } from "./formulario";

const fechaValida = (fecha: string) => {
  try {
    partesFecha(fecha);
    return true;
  } catch {
    return false;
  }
};

const textoOpcional = z
  .string()
  .max(500, "Máximo 500 caracteres.")
  .optional()
  .transform((v) => textoONulo(v));

const fechaOpcional = z
  .string()
  .optional()
  .transform((v) => textoONulo(v))
  .refine((v) => v === null || fechaValida(v), "Fecha inválida.");

const fechaObligatoria = (mensaje: string) =>
  z.string({ error: mensaje }).trim().min(1, mensaje).refine(fechaValida, "Fecha inválida.");

/** Datos de la ficha del atleta (crear y editar). */
export const esquemaAtleta = z
  .object({
    nombre: z.string({ error: "Escribe el nombre." }).trim().min(1, "Escribe el nombre.").max(120, "Máximo 120 caracteres."),
    contacto: textoOpcional,
    fecha_nacimiento: fechaOpcional,
    sexo: z
      .string()
      .optional()
      .transform((v) => textoONulo(v))
      .refine((v) => v === null || SEXOS.some((s) => s.valor === v), "Opción inválida."),
    eps: textoOpcional,
    contacto_emergencia_nombre: textoOpcional,
    contacto_emergencia_telefono: textoOpcional,
    disciplina_principal: textoOpcional,
    nivel: textoOpcional,
    fecha_inicio: fechaObligatoria("Indica la fecha de inicio con el entrenador."),
    autorizacion_datos: z
      .string()
      .optional()
      .transform((v) => v === "on" || v === "true"),
    fecha_autorizacion: fechaOpcional,
    notas: z
      .string()
      .max(5000, "Máximo 5000 caracteres.")
      .optional()
      .transform((v) => textoONulo(v)),
  })
  .superRefine((datos, ctx) => {
    if (datos.autorizacion_datos && !datos.fecha_autorizacion) {
      ctx.addIssue({ code: "custom", path: ["fecha_autorizacion"], message: "Indica la fecha de la autorización." });
    }
  });

export type DatosAtleta = z.output<typeof esquemaAtleta>;

export type ResultadoValidacion<T> = { ok: true; datos: T } | { ok: false; errores: Record<string, string> };

export function validarAtleta(valores: Record<string, string>): ResultadoValidacion<DatosAtleta> {
  const r = esquemaAtleta.safeParse(valores);
  return r.success ? { ok: true, datos: r.data } : { ok: false, errores: erroresDe(r.error) };
}

/**
 * Medidas iniciales del formulario de creación: campos "medida_<tipo>".
 * Los vacíos se ignoran.
 */
export function validarMedidasIniciales(
  valores: Record<string, string>,
): ResultadoValidacion<{ tipo: TipoMedida; valor: number }[]> {
  const medidas: { tipo: TipoMedida; valor: number }[] = [];
  const errores: Record<string, string> = {};
  for (const tipo of TIPOS_MEDIDA) {
    const texto = (valores[`medida_${tipo}`] ?? "").trim();
    if (!texto) continue;
    const r = leerMedida(tipo, texto);
    if (r.ok) medidas.push({ tipo, valor: r.valor });
    else errores[`medida_${tipo}`] = r.error;
  }
  return Object.keys(errores).length ? { ok: false, errores } : { ok: true, datos: medidas };
}

/** Una medida nueva desde la ficha: tipo, valor y fecha. */
export function validarMedida(
  valores: Record<string, string>,
): ResultadoValidacion<{ tipo: TipoMedida; valor: number; fecha: string }> {
  const tipo = valores.tipo as TipoMedida;
  if (!TIPOS_MEDIDA.includes(tipo)) return { ok: false, errores: { tipo: "Tipo de medida inválido." } };
  const fecha = (valores.fecha ?? "").trim();
  if (!fecha || !fechaValida(fecha)) return { ok: false, errores: { fecha: "Indica una fecha válida." } };
  const r = leerMedida(tipo, valores.valor ?? "");
  if (!r.ok) return { ok: false, errores: { valor: r.error } };
  return { ok: true, datos: { tipo, valor: r.valor, fecha } };
}

/** Test de velocidad crítica de nado desde la ficha: tiempos de 400 m y 200 m (m:ss) y fecha. */
export function validarTestCssFormulario(
  valores: Record<string, string>,
): ResultadoValidacion<{ tipo: "ritmo_umbral_natacion"; valor: number; fecha: string }> {
  const errores: Record<string, string> = {};
  const t400 = leerRitmo(valores.tiempo_400 ?? "");
  const t200 = leerRitmo(valores.tiempo_200 ?? "");
  if (t400 === null) errores.tiempo_400 = "Escribe minutos:segundos, por ejemplo 6:40.";
  if (t200 === null) errores.tiempo_200 = "Escribe minutos:segundos, por ejemplo 3:10.";
  const fecha = (valores.fecha ?? "").trim();
  if (!fecha || !fechaValida(fecha)) errores.fecha = "Indica una fecha válida.";
  if (Object.keys(errores).length || t400 === null || t200 === null) return { ok: false, errores };

  const r = validarTestCss(t400, t200);
  if (!r.ok) return { ok: false, errores: { tiempo_400: r.error } };
  return { ok: true, datos: { tipo: "ritmo_umbral_natacion", valor: r.css, fecha } };
}

export const esquemaObjetivo = z.object({
  descripcion: z.string({ error: "Describe el objetivo." }).trim().min(1, "Describe el objetivo.").max(200, "Máximo 200 caracteres."),
  fecha_objetivo: fechaOpcional,
  meta: textoOpcional,
  principal: z
    .string()
    .optional()
    .transform((v) => v === "on" || v === "true"),
});

export const esquemaLesion = z.object({
  zona: z.string({ error: "Indica la zona." }).trim().min(1, "Indica la zona.").max(100, "Máximo 100 caracteres."),
  descripcion: textoOpcional,
  fecha: fechaOpcional,
  estado: z.enum(ESTADOS_LESION.map((e) => e.valor) as [string, ...string[]], { error: "Estado inválido." }),
  notas: textoOpcional,
});

export function validarCon<T extends z.ZodType>(
  esquema: T,
  valores: Record<string, string>,
): ResultadoValidacion<z.output<T>> {
  const r = esquema.safeParse(valores);
  return r.success ? { ok: true, datos: r.data } : { ok: false, errores: erroresDe(r.error) };
}
