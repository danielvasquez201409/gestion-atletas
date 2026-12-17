/**
 * Lectura de archivos .fit (Garmin, Wahoo, Zwift…) con el SDK oficial de Garmin. Funciona en
 * el navegador: el archivo nunca se sube.
 */
import { Decoder, Stream } from "@garmin/fitsdk";

export type MuestraFit = { t: number; potencia: number | null; cadencia: number | null };

export type ActividadFit = {
  /** Fecha y hora de inicio. */
  inicio: Date;
  deporte: string | null;
  muestras: MuestraFit[];
};

const numero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Lee un .fit. Lanza un Error con un mensaje para el entrenador si el archivo no sirve. */
export function leerFit(datos: ArrayBuffer): ActividadFit {
  const stream = Stream.fromArrayBuffer(datos);
  if (!Decoder.isFIT(stream)) throw new Error("El archivo no es un .fit válido.");
  const decoder = new Decoder(stream);
  const { messages, errors } = decoder.read({ convertDateTimesToDates: true, applyScaleAndOffset: true, expandComponents: true });
  const registros = (messages.recordMesgs ?? []) as Record<string, unknown>[];
  if (!registros.length) {
    throw new Error(errors.length ? "El archivo .fit está dañado o incompleto." : "El archivo no tiene registros de la actividad.");
  }
  const tiempos = registros.map((r) => (r.timestamp instanceof Date ? r.timestamp.getTime() : NaN));
  const primero = tiempos.find(Number.isFinite);
  if (primero === undefined) throw new Error("El archivo no tiene tiempos en sus registros.");
  const muestras: MuestraFit[] = [];
  registros.forEach((r, i) => {
    if (!Number.isFinite(tiempos[i])) return;
    muestras.push({ t: Math.round((tiempos[i] - primero) / 1000), potencia: numero(r.power), cadencia: numero(r.cadence) });
  });
  muestras.sort((a, b) => a.t - b.t);
  const sesion = ((messages.sessionMesgs ?? []) as Record<string, unknown>[])[0];
  return {
    inicio: sesion?.startTime instanceof Date ? sesion.startTime : new Date(primero),
    deporte: typeof sesion?.sport === "string" ? sesion.sport : null,
    muestras,
  };
}
