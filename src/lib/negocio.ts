/**
 * Tablero del negocio: ingresos por mes y movimiento de atletas.
 * Funciones puras: reciben filas ya leídas de la base de datos y "hoy" (AAAA-MM-DD, Colombia).
 */

import { diferenciaEnDias, partesFecha, type FechaISO } from "@/lib/fechas";

/** Mes como texto "AAAA-MM". */
export type ClaveMes = string;

const mesDe = (fecha: FechaISO): ClaveMes => fecha.slice(0, 7);

/** Los últimos `cantidad` meses hasta el de `hoy` (incluido), del más viejo al más nuevo. */
export function ultimosMeses(hoy: FechaISO, cantidad = 12): ClaveMes[] {
  const { anio, mes } = partesFecha(hoy);
  const meses: ClaveMes[] = [];
  for (let i = cantidad - 1; i >= 0; i--) {
    const total = anio * 12 + (mes - 1) - i;
    meses.push(`${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`);
  }
  return meses;
}

/** Primer día del mes más viejo de la lista: desde ahí se leen pagos, ciclos y altas. */
export function inicioDelPeriodo(meses: readonly ClaveMes[]): FechaISO {
  return `${meses[0]}-01`;
}

export type IngresoMes = { mes: ClaveMes; recibido: number; esperado: number };

/**
 * Por mes: lo recibido (pagos con fecha en el mes) y lo esperado (ciclos de cobro que vencen
 * en el mes, sin los que estaban en pausa). Igual que «Esperado» y «Recibido» de la pestaña Cobros,
 * pero cuentan también los atletas que hoy están inactivos: en ese mes sí se les cobraba.
 */
export function ingresosPorMes(
  meses: readonly ClaveMes[],
  pagos: readonly { fecha: FechaISO; monto: number }[],
  ciclos: readonly { fecha_vencimiento: FechaISO; valor: number; en_pausa: boolean }[],
): IngresoMes[] {
  const filas = new Map(meses.map((m) => [m, { mes: m, recibido: 0, esperado: 0 }]));
  for (const p of pagos) {
    const fila = filas.get(mesDe(p.fecha));
    if (fila) fila.recibido += Number(p.monto);
  }
  for (const c of ciclos) {
    if (c.en_pausa) continue;
    const fila = filas.get(mesDe(c.fecha_vencimiento));
    if (fila) fila.esperado += Number(c.valor);
  }
  return [...filas.values()];
}

export type AtletaNegocio = {
  fecha_inicio: FechaISO;
  estado: "activo" | "pausado" | "inactivo";
  /** Fecha en que salió (solo inactivos). Aproximada: la última vez que se modificó su ficha. */
  fecha_baja: FechaISO | null;
};

export type MovimientoMes = { mes: ClaveMes; altas: number; bajas: number };

/** Por mes: atletas que empezaron (fecha de inicio) y que salieron (inactivos, por su fecha de baja). */
export function movimientoPorMes(meses: readonly ClaveMes[], atletas: readonly AtletaNegocio[]): MovimientoMes[] {
  const filas = new Map(meses.map((m) => [m, { mes: m, altas: 0, bajas: 0 }]));
  for (const a of atletas) {
    const alta = filas.get(mesDe(a.fecha_inicio));
    if (alta) alta.altas += 1;
    if (a.estado === "inactivo" && a.fecha_baja) {
      const baja = filas.get(mesDe(a.fecha_baja));
      if (baja) baja.bajas += 1;
    }
  }
  return [...filas.values()];
}

/** Meses entre dos fechas, con un decimal (30,44 días por mes en promedio). */
export function mesesEntre(desde: FechaISO, hasta: FechaISO): number {
  const dias = Math.max(diferenciaEnDias(desde, hasta), 0);
  return Math.round((dias / 30.44) * 10) / 10;
}

function promedio(valores: number[]): number | null {
  if (!valores.length) return null;
  return Math.round((valores.reduce((t, v) => t + v, 0) / valores.length) * 10) / 10;
}

/**
 * Cuántos atletas hay en cada estado y cuánto tiempo se quedan:
 * - permanenciaActuales: meses promedio con el entrenador de los activos y pausados, hasta hoy.
 * - permanenciaSalieron: meses promedio que estuvieron los inactivos, hasta su fecha de baja.
 */
export function resumenAtletas(atletas: readonly AtletaNegocio[], hoy: FechaISO) {
  const actuales = atletas.filter((a) => a.estado !== "inactivo");
  const salieron = atletas.filter((a) => a.estado === "inactivo" && a.fecha_baja);
  return {
    activos: atletas.filter((a) => a.estado === "activo").length,
    pausados: atletas.filter((a) => a.estado === "pausado").length,
    inactivos: atletas.filter((a) => a.estado === "inactivo").length,
    permanenciaActuales: promedio(actuales.map((a) => mesesEntre(a.fecha_inicio, hoy))),
    permanenciaSalieron: promedio(salieron.map((a) => mesesEntre(a.fecha_inicio, a.fecha_baja as FechaISO))),
  };
}

/**
 * Valores redondos para las líneas guía del gráfico (0 y 3 más), que cubren `maximo`.
 * Pasos de 1, 2 o 5 por una potencia de 10: 0 / 500.000 / 1.000.000 / 1.500.000.
 */
export function escalaDelGrafico(maximo: number, lineas = 3): number[] {
  if (maximo <= 0) return [0];
  const bruto = maximo / lineas;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((f) => f * potencia).find((p) => p * lineas >= maximo) ?? 10 * potencia;
  return Array.from({ length: lineas + 1 }, (_, i) => i * paso);
}
