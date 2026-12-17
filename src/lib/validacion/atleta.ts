import { z } from "zod";
import { TIPOS_MEDIDA, leerMedida, type TipoMedida } from "@/lib/medidas";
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
    biela_mm: z
      .string()
      .optional()
      .transform((v) => textoONulo(v))
      .transform((v) => (v === null ? null : Number(v.replace(",", "."))))
      .refine((v) => v === null || (Number.isFinite(v) && v >= 140 && v <= 200), "Largo de biela entre 140 y 200 mm (por ejemplo 172.5).")
      .transform((v) => (v === null ? null : Math.round(v * 10) / 10)),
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
