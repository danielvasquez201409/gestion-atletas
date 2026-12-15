import type { z } from "zod";

/** Estado que devuelven las acciones de formulario a useActionState. */
export type EstadoFormulario = {
  ok?: boolean;
  /** Mensaje general (por ejemplo, error de conexión). */
  error?: string;
  /** Error por campo, con el nombre del campo como clave. */
  errores?: Record<string, string>;
  /** Lo que se escribió, para no perderlo si hay error (React limpia el formulario tras la acción). */
  valores?: Record<string, string>;
};

export const ESTADO_INICIAL: EstadoFormulario = {};

/** Copia los campos de texto del formulario a un objeto simple. */
export function valoresDe(formData: FormData): Record<string, string> {
  const valores: Record<string, string> = {};
  for (const [clave, valor] of formData.entries()) {
    if (typeof valor === "string" && !clave.startsWith("$ACTION")) valores[clave] = valor;
  }
  return valores;
}

/** Convierte los errores de zod en { campo: mensaje } (el primero de cada campo). */
export function erroresDe(error: z.ZodError): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const problema of error.issues) {
    const campo = String(problema.path[0] ?? "general");
    errores[campo] ??= problema.message;
  }
  return errores;
}

/** Texto opcional: "" o solo espacios se guarda como null. */
export function textoONulo(valor: string | undefined | null): string | null {
  const limpio = (valor ?? "").trim();
  return limpio === "" ? null : limpio;
}
