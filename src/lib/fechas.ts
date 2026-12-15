/**
 * Utilidades de fechas "de calendario" (sin hora) en la zona horaria de Colombia.
 *
 * Las fechas de cobro, semanas y carreras se manejan como texto ISO "AAAA-MM-DD".
 * Así se evitan corrimientos de un día por zonas horarias: Colombia es UTC-5 sin
 * horario de verano, pero el servidor puede estar en cualquier zona.
 */

export const ZONA_HORARIA = "America/Bogota";

/** Fecha de calendario en formato "AAAA-MM-DD". */
export type FechaISO = string;

const PATRON_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Separa una fecha ISO en año, mes (1-12) y día. Lanza error si no es válida. */
export function partesFecha(fecha: FechaISO): { anio: number; mes: number; dia: number } {
  const m = PATRON_FECHA.exec(fecha);
  if (!m) throw new Error(`Fecha inválida: "${fecha}". Se espera AAAA-MM-DD.`);
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > diasDelMes(anio, mes)) {
    throw new Error(`Fecha inválida: "${fecha}".`);
  }
  return { anio, mes, dia };
}

/** Arma una fecha ISO a partir de año, mes (1-12) y día. */
export function crearFecha(anio: number, mes: number, dia: number): FechaISO {
  const a = String(anio).padStart(4, "0");
  const m = String(mes).padStart(2, "0");
  const d = String(dia).padStart(2, "0");
  return `${a}-${m}-${d}`;
}

/** Cantidad de días del mes (mes de 1 a 12). Tiene en cuenta años bisiestos. */
export function diasDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

/** Último día del mes de la fecha dada, como fecha ISO. */
export function ultimoDiaDelMes(anio: number, mes: number): FechaISO {
  return crearFecha(anio, mes, diasDelMes(anio, mes));
}

/** Fecha de hoy en Colombia. `ahora` permite fijar el momento en las pruebas. */
export function hoyEnColombia(ahora: Date = new Date()): FechaISO {
  // "en-CA" produce el formato AAAA-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ahora);
}

function aUTC(fecha: FechaISO): Date {
  const { anio, mes, dia } = partesFecha(fecha);
  return new Date(Date.UTC(anio, mes - 1, dia));
}

function desdeUTC(d: Date): FechaISO {
  return crearFecha(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** Suma (o resta, con valores negativos) días a una fecha. */
export function sumarDias(fecha: FechaISO, dias: number): FechaISO {
  const d = aUTC(fecha);
  d.setUTCDate(d.getUTCDate() + dias);
  return desdeUTC(d);
}

/** Diferencia en días entre dos fechas: positiva si `hasta` es posterior a `desde`. */
export function diferenciaEnDias(desde: FechaISO, hasta: FechaISO): number {
  return Math.round((aUTC(hasta).getTime() - aUTC(desde).getTime()) / 86_400_000);
}

/** Lunes de la semana (lunes a domingo) a la que pertenece la fecha. */
export function lunesDeLaSemana(fecha: FechaISO): FechaISO {
  const diaSemana = aUTC(fecha).getUTCDay(); // 0 = domingo, 1 = lunes, ... 6 = sábado
  const retroceso = diaSemana === 0 ? 6 : diaSemana - 1;
  return sumarDias(fecha, -retroceso);
}

/** Domingo que cierra la semana de la fecha dada. */
export function domingoDeLaSemana(fecha: FechaISO): FechaISO {
  return sumarDias(lunesDeLaSemana(fecha), 6);
}

/** Edad cumplida en años a la fecha `hoy`. */
export function calcularEdad(fechaNacimiento: FechaISO, hoy: FechaISO): number {
  const n = partesFecha(fechaNacimiento);
  const h = partesFecha(hoy);
  const yaCumplio = h.mes > n.mes || (h.mes === n.mes && h.dia >= n.dia);
  return h.anio - n.anio - (yaCumplio ? 0 : 1);
}

const formatoLargo = new Intl.DateTimeFormat("es-CO", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const formatoCorto = new Intl.DateTimeFormat("es-CO", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});

/** "14 de diciembre de 2026" */
export function formatearFechaLarga(fecha: FechaISO): string {
  return formatoLargo.format(aUTC(fecha));
}

/** "14 dic" */
export function formatearFechaCorta(fecha: FechaISO): string {
  return formatoCorto.format(aUTC(fecha));
}

const formatoMes = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", month: "short" });

/** Semana de lunes a domingo: "14 – 20 de dic" o, si cambia de mes, "29 de dic – 4 de ene". */
export function formatearSemana(lunes: FechaISO): string {
  const domingo = sumarDias(lunes, 6);
  const a = partesFecha(lunes);
  const b = partesFecha(domingo);
  if (a.mes === b.mes) return `${a.dia} – ${b.dia} de ${formatoMes.format(aUTC(domingo)).replace(".", "")}`;
  return `${formatearFechaCorta(lunes)} – ${formatearFechaCorta(domingo)}`;
}
