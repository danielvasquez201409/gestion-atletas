/**
 * Lógica de cobros (paso 7): funciones puras, sin base de datos, con pruebas en cobros.test.ts.
 * Montos en pesos colombianos como enteros. Fechas como texto AAAA-MM-DD.
 *
 * Reglas (requisitos, sección 5):
 * - Fecha de cobro: el mismo día del mes que fecha_base_cobro; si es 29, 30 o 31, el último día de cada mes.
 * - Un pago tardío no corre las fechas siguientes (las fechas solo dependen de la fecha base).
 * - Al abrir la app se crean los ciclos que falten hasta el mes en curso, solo de atletas activos.
 * - Cada ciclo toma la tarifa vigente en su fecha y conserva ese valor. Sin tarifa vigente no hay ciclo.
 * - Estados: pendiente, parcial, pagado (cubierto en su fecha o después) y pagado_adelantado
 *   (cubierto completo antes de su vencimiento). El dinero que sobra no se guarda como saldo a favor.
 * - Pausa: no se generan ciclos; los del mes de la pausa en adelante se marcan en_pausa.
 *   Reanudar fija una nueva fecha_base_cobro.
 */
import {
  crearFecha,
  diferenciaEnDias,
  partesFecha,
  sumarDias,
  ultimoDiaDelMes,
  type FechaISO,
} from "./fechas";

export type EstadoCiclo = "pendiente" | "parcial" | "pagado" | "pagado_adelantado";

export const ESTADOS_CICLO: readonly { valor: EstadoCiclo; etiqueta: string }[] = [
  { valor: "pendiente", etiqueta: "Pendiente" },
  { valor: "parcial", etiqueta: "Parcial" },
  { valor: "pagado", etiqueta: "Pagado" },
  { valor: "pagado_adelantado", etiqueta: "Pagado por adelantado" },
];

// ---------------------------------------------------------------------------
// Fechas de cobro
// ---------------------------------------------------------------------------

/** Fecha de cobro de un mes dado, según la fecha base. */
export function fechaDeCobroEnMes(base: FechaISO, anio: number, mes: number): FechaISO {
  const { dia } = partesFecha(base);
  return dia >= 29 ? ultimoDiaDelMes(anio, mes) : crearFecha(anio, mes, dia);
}

const siguienteMes = (anio: number, mes: number) => (mes === 12 ? { anio: anio + 1, mes: 1 } : { anio, mes: mes + 1 });

/** Todas las fechas de cobro desde el mes de la fecha base hasta `hasta` (incluida). */
export function fechasDeCobro(base: FechaISO, hasta: FechaISO): FechaISO[] {
  const fechas: FechaISO[] = [];
  let { anio, mes } = partesFecha(base);
  for (;;) {
    const fecha = fechaDeCobroEnMes(base, anio, mes);
    if (fecha > hasta) break;
    fechas.push(fecha);
    ({ anio, mes } = siguienteMes(anio, mes));
  }
  return fechas;
}

/** Las `cantidad` fechas de cobro siguientes a `despuesDe` (para añadir ciclos futuros al registrar un pago). */
export function siguientesFechasDeCobro(base: FechaISO, despuesDe: FechaISO, cantidad: number): FechaISO[] {
  const fechas: FechaISO[] = [];
  let { anio, mes } = partesFecha(despuesDe);
  while (fechas.length < cantidad) {
    const fecha = fechaDeCobroEnMes(base, anio, mes);
    if (fecha > despuesDe) fechas.push(fecha);
    ({ anio, mes } = siguienteMes(anio, mes));
  }
  return fechas;
}

// ---------------------------------------------------------------------------
// Tarifas y generación de ciclos
// ---------------------------------------------------------------------------

export type Tarifa = { valor_mensual: number; vigente_desde: FechaISO };

/** Valor mensual vigente en una fecha (la tarifa más reciente que ya rige). null si no hay. */
export function tarifaVigente(tarifas: readonly Tarifa[], fecha: FechaISO): number | null {
  let vigente: Tarifa | null = null;
  for (const t of tarifas) {
    if (t.vigente_desde <= fecha && (!vigente || t.vigente_desde > vigente.vigente_desde)) vigente = t;
  }
  return vigente ? Number(vigente.valor_mensual) : null;
}

/**
 * Ciclos que hay que crear al abrir la app: desde la fecha base hasta el ciclo del mes en curso
 * (aunque venza más adelante en el mes), que no existan ya y que tengan tarifa vigente.
 */
export function ciclosQueFaltan({
  estado,
  fecha_base_cobro,
  tarifas,
  existentes,
  hoy,
}: {
  estado: string;
  fecha_base_cobro: FechaISO;
  tarifas: readonly Tarifa[];
  existentes: Iterable<FechaISO>;
  hoy: FechaISO;
}): { fecha_vencimiento: FechaISO; valor: number }[] {
  if (estado !== "activo") return [];
  const { anio, mes } = partesFecha(hoy);
  const yaExisten = new Set(existentes);
  const nuevos: { fecha_vencimiento: FechaISO; valor: number }[] = [];
  for (const fecha of fechasDeCobro(fecha_base_cobro, ultimoDiaDelMes(anio, mes))) {
    if (yaExisten.has(fecha)) continue;
    const valor = tarifaVigente(tarifas, fecha);
    if (valor === null) continue;
    nuevos.push({ fecha_vencimiento: fecha, valor });
  }
  return nuevos;
}

// ---------------------------------------------------------------------------
// Pagos
// ---------------------------------------------------------------------------

export type Asignacion = { monto: number; fecha_pago: FechaISO };

/** Estado, pagado y saldo de un ciclo según lo que se le ha asignado de los pagos. */
export function calcularEstadoCiclo(
  ciclo: { valor: number; fecha_vencimiento: FechaISO },
  asignaciones: readonly Asignacion[],
): { estado: EstadoCiclo; pagado: number; saldo: number } {
  const valor = Number(ciclo.valor);
  const ordenadas = [...asignaciones].sort((a, b) => a.fecha_pago.localeCompare(b.fecha_pago));
  let pagado = 0;
  let completadoEl: FechaISO | null = null;
  for (const a of ordenadas) {
    pagado += Number(a.monto);
    if (completadoEl === null && pagado >= valor) completadoEl = a.fecha_pago;
  }
  const saldo = Math.max(valor - pagado, 0);
  if (pagado === 0 && valor > 0) return { estado: "pendiente", pagado, saldo };
  if (pagado < valor) return { estado: "parcial", pagado, saldo };
  // Un ciclo de valor 0 (acuerdo con el atleta) cuenta como pagado.
  const adelantado = completadoEl !== null && completadoEl < ciclo.fecha_vencimiento;
  return { estado: adelantado ? "pagado_adelantado" : "pagado", pagado, saldo };
}

/**
 * Reparte un pago entre los ciclos elegidos, en el orden dado (del más antiguo al más nuevo):
 * llena cada saldo antes de pasar al siguiente. Lo que sobre no se guarda (sin saldo a favor).
 */
export function repartirPago(
  monto: number,
  ciclos: readonly { id: string; saldo: number }[],
): { asignaciones: { ciclo_id: string; monto: number }[]; sobrante: number } {
  let restante = monto;
  const asignaciones: { ciclo_id: string; monto: number }[] = [];
  for (const c of ciclos) {
    if (restante <= 0) break;
    const parte = Math.min(restante, Math.max(Number(c.saldo), 0));
    if (parte <= 0) continue;
    asignaciones.push({ ciclo_id: c.id, monto: parte });
    restante -= parte;
  }
  return { asignaciones, sobrante: restante };
}

// ---------------------------------------------------------------------------
// Pausas
// ---------------------------------------------------------------------------

/** Ciclos que se marcan en_pausa al pausar: los del mes de la pausa y siguientes. */
export function ciclosAMarcarEnPausa(
  ciclos: readonly { id: string; fecha_vencimiento: FechaISO }[],
  fechaPausa: FechaISO,
): string[] {
  const { anio, mes } = partesFecha(fechaPausa);
  const inicioDelMes = crearFecha(anio, mes, 1);
  return ciclos.filter((c) => c.fecha_vencimiento >= inicioDelMes).map((c) => c.id);
}

// ---------------------------------------------------------------------------
// Resúmenes y alertas
// ---------------------------------------------------------------------------

type CicloResumen = {
  id: string;
  atleta_id: string;
  fecha_vencimiento: FechaISO;
  valor: number;
  saldo: number;
  estado: string;
  en_pausa: boolean;
};

const porCobrar = (c: CicloResumen) => !c.en_pausa && (c.estado === "pendiente" || c.estado === "parcial");

/**
 * Vencen en los próximos 7 días (hoy incluido), atrasados con días de atraso y saldo,
 * y esperado frente a recibido en el mes de `hoy`. Los ciclos en pausa no entran.
 */
export function resumenCobros<T extends CicloResumen>(
  ciclos: readonly T[],
  pagos: readonly { monto: number; fecha: FechaISO }[],
  hoy: FechaISO,
) {
  const limite = sumarDias(hoy, 7);
  const porFecha = (a: T, b: T) => a.fecha_vencimiento.localeCompare(b.fecha_vencimiento);

  const porVencer = ciclos
    .filter((c) => porCobrar(c) && c.fecha_vencimiento >= hoy && c.fecha_vencimiento <= limite)
    .sort(porFecha);

  const atrasados = ciclos
    .filter((c) => porCobrar(c) && c.fecha_vencimiento < hoy)
    .sort(porFecha)
    .map((c) => ({ ...c, diasAtraso: diferenciaEnDias(c.fecha_vencimiento, hoy) }));

  const mesDe = (fecha: FechaISO) => fecha.slice(0, 7);
  const mesActual = mesDe(hoy);
  const esperado = ciclos
    .filter((c) => !c.en_pausa && mesDe(c.fecha_vencimiento) === mesActual)
    .reduce((total, c) => total + Number(c.valor), 0);
  const recibido = pagos.filter((p) => mesDe(p.fecha) === mesActual).reduce((total, p) => total + Number(p.monto), 0);

  return { porVencer, atrasados, mes: { esperado, recibido } };
}

/**
 * Saldo que se muestra de un ciclo. Si el entrenador lo marcó pagado a mano (acuerdo con el atleta),
 * no se le debe nada aunque no tenga pagos asignados.
 */
export function saldoDeCiclo(ciclo: { valor: number; estado: string }, pagado: number): number {
  if (ciclo.estado === "pagado" || ciclo.estado === "pagado_adelantado") return 0;
  return Math.max(Number(ciclo.valor) - pagado, 0);
}

/** "el día 14 de cada mes" o "el último día de cada mes" (29, 30 y 31). */
export function describirDiaDeCobro(base: FechaISO): string {
  const { dia } = partesFecha(base);
  return dia >= 29 ? "el último día de cada mes" : `el día ${dia} de cada mes`;
}
