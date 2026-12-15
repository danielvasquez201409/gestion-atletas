/**
 * Control semanal: reglas puras (sin base de datos) para poder probarlas.
 * Las semanas van de lunes a domingo y se identifican por su lunes (semana_inicio).
 */
import { lunesDeLaSemana, partesFecha, sumarDias, type FechaISO } from "./fechas";

/** Solo los atletas activos tienen fila en el control semanal (no los pausados ni los inactivos). */
export function generaFila(estado: string): boolean {
  return estado === "activo";
}

/**
 * Atletas que necesitan fila en la semana y aún no la tienen.
 * Repetir el cálculo después de crear las filas devuelve una lista vacía.
 */
export function atletasSinFila(
  atletas: readonly { id: string; estado: string }[],
  conFila: Iterable<string>,
): string[] {
  const yaTienen = new Set(conFila);
  return atletas.filter((a) => generaFila(a.estado) && !yaTienen.has(a.id)).map((a) => a.id);
}

/** Semana que pide la pantalla (?semana=AAAA-MM-DD), llevada a su lunes. Nunca después de la semana en curso. */
export function semanaPedida(parametro: string | undefined, hoy: FechaISO): FechaISO {
  const actual = lunesDeLaSemana(hoy);
  if (!parametro) return actual;
  try {
    partesFecha(parametro);
  } catch {
    return actual;
  }
  const lunes = lunesDeLaSemana(parametro);
  return lunes > actual ? actual : lunes;
}

export const semanaAnterior = (lunes: FechaISO) => sumarDias(lunes, -7);
export const semanaSiguiente = (lunes: FechaISO) => sumarDias(lunes, 7);

export type CasillaSemana = "analizada" | "planeada";

/** Cambios a guardar al marcar o desmarcar una casilla: al marcar se guarda la fecha; al desmarcar se borra. */
export function cambioDeCasilla(casilla: CasillaSemana, marcada: boolean, hoy: FechaISO) {
  const fecha = marcada ? hoy : null;
  return casilla === "analizada"
    ? { analizada: marcada, fecha_analisis: fecha }
    : { planeada: marcada, fecha_plan: fecha };
}

type FilaResumen = { analizada: boolean; planeada: boolean };

/** Pendiente: le falta el análisis o el plan. */
export const esPendiente = (fila: FilaResumen) => !fila.analizada || !fila.planeada;

export function resumenSemana(filas: readonly FilaResumen[]) {
  return {
    total: filas.length,
    analizadas: filas.filter((f) => f.analizada).length,
    planeadas: filas.filter((f) => f.planeada).length,
    pendientes: filas.filter(esPendiente).length,
  };
}
