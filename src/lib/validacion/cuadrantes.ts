import { z } from "zod";
import { PROTOCOLOS } from "@/lib/cuadrantes";

const porcentaje = z.number().min(0).max(100);
const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Identificador inválido.");

/** Lo que el navegador envía al guardar un análisis por cuadrantes (el .fit nunca viaja). */
export const esquemaGuardarCuadrantes = z
  .object({
    id: uuid,
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida."),
    tipo: z.enum(["test", "carrera", "entrenamiento"], { error: "Elige el tipo de actividad." }),
    protocolo: z.enum(PROTOCOLOS).nullable(),
    ftp: z.number().int("El FTP va en vatios enteros.").min(50, "FTP entre 50 y 700 W.").max(700, "FTP entre 50 y 700 W."),
    cadencia_umbral: z.number().min(30, "Cadencia de umbral entre 30 y 150 rpm.").max(150, "Cadencia de umbral entre 30 y 150 rpm."),
    biela_mm: z.number().min(140, "Largo de biela entre 140 y 200 mm.").max(200, "Largo de biela entre 140 y 200 mm."),
    inicio_s: z.number().int().min(0),
    fin_s: z.number().int(),
    potencia_media: z.number().min(0).max(3000).nullable(),
    segundos_pedaleando: z.number().int().positive("En el tramo no hay segundos pedaleando."),
    q1: porcentaje,
    q2: porcentaje,
    q3: porcentaje,
    q4: porcentaje,
    esfuerzo_5min: z.boolean().nullable(),
    referencia_id: uuid.nullable(),
    con_imagen: z.boolean(),
    notas: z.string().max(4000, "Notas: máximo 4000 caracteres."),
  })
  .superRefine((d, ctx) => {
    const error = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (d.fin_s <= d.inicio_s) error("fin_s", "El fin del tramo debe ir después del inicio.");
    if ((d.tipo === "test") !== (d.protocolo !== null)) error("protocolo", "Solo los tests llevan protocolo.");
    if (d.esfuerzo_5min !== null && d.protocolo !== "20min") error("esfuerzo_5min", "El esfuerzo de 5 min previo solo aplica al test de 20 min.");
    if (d.protocolo === "20min" && d.esfuerzo_5min === null) error("esfuerzo_5min", "Indica si hubo un esfuerzo máximo de 5 min antes.");
    if (d.tipo === "test" && d.referencia_id !== null) error("referencia_id", "Un test no usa otro test de referencia.");
    const suma = d.q1 + d.q2 + d.q3 + d.q4;
    if (Math.abs(suma - 100) > 0.5) error("q1", "Los porcentajes de los cuadrantes no suman 100.");
  });

export type GuardarCuadrantes = z.output<typeof esquemaGuardarCuadrantes>;

export function validarGuardarCuadrantes(datos: unknown): { ok: true; datos: GuardarCuadrantes } | { ok: false; error: string } {
  const r = esquemaGuardarCuadrantes.safeParse(datos);
  return r.success ? { ok: true, datos: r.data } : { ok: false, error: r.error.issues[0]?.message ?? "Datos inválidos." };
}

/** Ruta de la imagen del gráfico en el espacio "analisis". */
export const rutaImagenCuadrantes = (atletaId: string, id: string) => `${atletaId}/${id}/cuadrantes.png`;
