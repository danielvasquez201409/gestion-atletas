import "server-only";
import { clienteConSesion } from "./sesion";
import { esIdValido } from "./atletas";
import { calcularEstadoCiclo, ciclosQueFaltan, saldoDeCiclo } from "@/lib/cobros";
import { crearFecha, partesFecha, ultimoDiaDelMes, type FechaISO } from "@/lib/fechas";

type Cliente = Awaited<ReturnType<typeof clienteConSesion>>;

/** Divide una lista larga de ids para no armar URLs enormes en las consultas. */
function enTrozos<T>(lista: readonly T[], tamano = 100): T[][] {
  const trozos: T[][] = [];
  for (let i = 0; i < lista.length; i += tamano) trozos.push(lista.slice(i, i + tamano));
  return trozos;
}

/** Suma lo asignado de los pagos a cada ciclo, con la fecha de cada pago. */
async function asignacionesDe(supabase: Cliente, cicloIds: string[]) {
  const porCiclo = new Map<string, { monto: number; fecha_pago: string }[]>();
  for (const ids of enTrozos(cicloIds)) {
    const { data, error } = await supabase
      .from("pago_ciclo")
      .select("ciclo_id, monto_asignado, pago:pago_id (fecha)")
      .in("ciclo_id", ids);
    if (error) throw new Error(`No se pudieron cargar los pagos: ${error.message}`);
    for (const a of data ?? []) {
      const lista = porCiclo.get(a.ciclo_id) ?? [];
      lista.push({ monto: Number(a.monto_asignado), fecha_pago: a.pago?.fecha ?? "" });
      porCiclo.set(a.ciclo_id, lista);
    }
  }
  return porCiclo;
}

const pagadoDe = (asignaciones: { monto: number }[] | undefined) =>
  (asignaciones ?? []).reduce((total, a) => total + a.monto, 0);

// ---------------------------------------------------------------------------
// Escritura compartida por las acciones
// ---------------------------------------------------------------------------

/**
 * Crea los ciclos que faltan hasta el mes en curso de los atletas activos (o de uno solo).
 * Se llama al abrir la app. Repetirla no duplica: cálculo + unique (atleta_id, fecha_vencimiento).
 */
export async function crearCiclosQueFaltan(supabase: Cliente, hoy: FechaISO, atletaId?: string) {
  let consulta = supabase.from("atleta").select("id, estado, fecha_base_cobro").eq("estado", "activo");
  if (atletaId) consulta = consulta.eq("id", atletaId);
  const { data: atletas, error } = await consulta;
  if (error) throw new Error(`No se pudieron preparar los cobros: ${error.message}`);
  if (!atletas?.length) return;

  const ids = atletas.map((a) => a.id);
  const tarifas = new Map<string, { valor_mensual: number; vigente_desde: string }[]>();
  const existentes = new Map<string, string[]>();
  for (const trozo of enTrozos(ids)) {
    const [t, c] = await Promise.all([
      supabase.from("tarifa").select("atleta_id, valor_mensual, vigente_desde").in("atleta_id", trozo),
      supabase.from("ciclo_cobro").select("atleta_id, fecha_vencimiento").in("atleta_id", trozo),
    ]);
    const e = t.error ?? c.error;
    if (e) throw new Error(`No se pudieron preparar los cobros: ${e.message}`);
    for (const fila of t.data ?? []) tarifas.set(fila.atleta_id, [...(tarifas.get(fila.atleta_id) ?? []), fila]);
    for (const fila of c.data ?? [])
      existentes.set(fila.atleta_id, [...(existentes.get(fila.atleta_id) ?? []), fila.fecha_vencimiento]);
  }

  const nuevos = atletas.flatMap((a) =>
    ciclosQueFaltan({
      estado: a.estado,
      fecha_base_cobro: a.fecha_base_cobro,
      tarifas: tarifas.get(a.id) ?? [],
      existentes: existentes.get(a.id) ?? [],
      hoy,
    }).map((c) => ({ ...c, atleta_id: a.id })),
  );
  if (!nuevos.length) return;
  const { error: errorCrear } = await supabase
    .from("ciclo_cobro")
    .upsert(nuevos, { onConflict: "atleta_id,fecha_vencimiento", ignoreDuplicates: true });
  if (errorCrear) throw new Error(`No se pudieron crear los ciclos: ${errorCrear.message}`);
}

/** Recalcula el estado de los ciclos según los pagos asignados (tras registrar o borrar un pago). */
export async function recalcularCiclos(supabase: Cliente, cicloIds: string[]) {
  if (!cicloIds.length) return;
  const { data: ciclos, error } = await supabase
    .from("ciclo_cobro")
    .select("id, valor, fecha_vencimiento, estado")
    .in("id", cicloIds);
  if (error) throw new Error(`No se pudieron actualizar los ciclos: ${error.message}`);
  const asignaciones = await asignacionesDe(supabase, cicloIds);
  for (const c of ciclos ?? []) {
    const { estado } = calcularEstadoCiclo(
      { valor: Number(c.valor), fecha_vencimiento: c.fecha_vencimiento },
      asignaciones.get(c.id) ?? [],
    );
    if (estado === c.estado) continue;
    const { error: e } = await supabase.from("ciclo_cobro").update({ estado }).eq("id", c.id);
    if (e) throw new Error(`No se pudieron actualizar los ciclos: ${e.message}`);
  }
}

// ---------------------------------------------------------------------------
// Lecturas
// ---------------------------------------------------------------------------

/** Todo lo de cobros de un atleta: tarifas, ciclos con saldo, pagos y pausas. */
export async function cobrosDeAtleta(atletaId: string) {
  if (!esIdValido(atletaId)) return null;
  const supabase = await clienteConSesion();
  const [tarifas, ciclos, pagos, pausas] = await Promise.all([
    supabase.from("tarifa").select("*").eq("atleta_id", atletaId).order("vigente_desde", { ascending: false }),
    supabase.from("ciclo_cobro").select("*").eq("atleta_id", atletaId).order("fecha_vencimiento", { ascending: false }),
    supabase
      .from("pago")
      .select("*, pago_ciclo (monto_asignado, ciclo:ciclo_id (fecha_vencimiento))")
      .eq("atleta_id", atletaId)
      .order("fecha", { ascending: false })
      .order("creado_en", { ascending: false }),
    supabase.from("pausa").select("*").eq("atleta_id", atletaId).order("fecha_pausa", { ascending: false }),
  ]);
  const error = tarifas.error ?? ciclos.error ?? pagos.error ?? pausas.error;
  if (error) throw new Error(`No se pudieron cargar los cobros: ${error.message}`);

  const asignaciones = await asignacionesDe(
    supabase,
    (ciclos.data ?? []).map((c) => c.id),
  );
  return {
    tarifas: tarifas.data ?? [],
    ciclos: (ciclos.data ?? []).map((c) => {
      const pagado = pagadoDe(asignaciones.get(c.id));
      return { ...c, valor: Number(c.valor), pagado, saldo: saldoDeCiclo({ valor: Number(c.valor), estado: c.estado }, pagado) };
    }),
    pagos: pagos.data ?? [],
    pausas: pausas.data ?? [],
  };
}

export type CobrosAtleta = NonNullable<Awaited<ReturnType<typeof cobrosDeAtleta>>>;

/**
 * Datos para la vista de pagos: ciclos por cobrar o del mes en curso, con saldo,
 * de atletas que no están inactivos; y pagos del mes y recientes.
 */
export async function datosDePagos(hoy: FechaISO) {
  const supabase = await clienteConSesion();
  const { anio, mes } = partesFecha(hoy);
  const inicioMes = crearFecha(anio, mes, 1);
  const finMes = ultimoDiaDelMes(anio, mes);

  const [ciclos, pagos, pagosMes] = await Promise.all([
    supabase
      .from("ciclo_cobro")
      .select("*, atleta:atleta_id (id, nombre, estado)")
      .or(`estado.in.(pendiente,parcial),and(fecha_vencimiento.gte.${inicioMes},fecha_vencimiento.lte.${finMes})`)
      .order("fecha_vencimiento"),
    supabase
      .from("pago")
      .select("id, fecha, monto, medio, nota, atleta:atleta_id (id, nombre, estado)")
      .order("fecha", { ascending: false })
      .order("creado_en", { ascending: false })
      .limit(15),
    supabase.from("pago").select("monto, fecha").gte("fecha", inicioMes).lte("fecha", finMes),
  ]);
  const error = ciclos.error ?? pagos.error ?? pagosMes.error;
  if (error) throw new Error(`No se pudieron cargar los pagos: ${error.message}`);

  const visibles = (ciclos.data ?? []).filter((c) => c.atleta && c.atleta.estado !== "inactivo");
  const asignaciones = await asignacionesDe(
    supabase,
    visibles.map((c) => c.id),
  );
  return {
    ciclos: visibles.map((c) => {
      const pagado = pagadoDe(asignaciones.get(c.id));
      return { ...c, valor: Number(c.valor), saldo: saldoDeCiclo({ valor: Number(c.valor), estado: c.estado }, pagado) };
    }),
    // Para "recibido en el mes" cuentan todos los pagos del mes, también de atletas ya inactivos.
    pagosDelMes: (pagosMes.data ?? []).map((p) => ({ ...p, monto: Number(p.monto) })),
    pagosRecientes: pagos.data ?? [],
  };
}
