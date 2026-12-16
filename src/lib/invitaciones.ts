import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** Días que dura un enlace de registro. */
export const DIAS_VIGENCIA = 7;

/** Token aleatorio de 256 bits para el enlace, apto para URL. */
export function nuevoToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Huella sha256 del token: es lo único que se guarda en la base (igual que en SQL). */
export function huellaToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Un token con la forma esperada (43 caracteres base64url). Evita consultas con basura. */
export function tokenConForma(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

/** Fecha y hora de vencimiento de un enlace creado ahora. */
export function venceEn(ahora: Date = new Date()): string {
  return new Date(ahora.getTime() + DIAS_VIGENCIA * 24 * 60 * 60 * 1000).toISOString();
}
