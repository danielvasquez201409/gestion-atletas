"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { clienteConSesion } from "@/lib/datos/sesion";
import { esIdValido } from "@/lib/datos/atletas";
import { crearCiclosQueFaltan, recalcularCiclos } from "@/lib/datos/cobros";
import { crearFilasQueFaltan } from "@/lib/datos/semanas";
import {
  calcularEstadoCiclo,
  ciclosAMarcarEnPausa,
  repartirPago,
  siguientesFechasDeCobro,
  tarifaVigente,
} from "@/lib/cobros";
import { hoyEnColombia } from "@/lib/fechas";
import { validarCon } from "@/lib/validacion/atleta";
import { esquemaCiclo, esquemaPago, esquemaPausa, esquemaReanudar, esquemaTarifa } from "@/lib/validacion/cobros";
import { valoresDe, type EstadoFormulario } from "@/lib/validacion/formulario";

const ERROR_GUARDAR = "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.";

/** Cuántos meses hacia adelante se pueden añadir como ciclos futuros en un pago. */
const MAX_CICLOS_FUTUROS = 12;

function exigirId(id: string) {
  if (!esIdValido(id)) throw new Error("Identificador inválido.");
}

type Cliente = Awaited<ReturnType<typeof clienteConSesion>>;

/** Prepara semana y cobros de un atleta que vuelve a estar activo. Si falla, se hace al abrir la app. */
async function prepararAtletaActivo(supabase: Cliente, atletaId: string) {
  const hoy = hoyEnColombia();
  try {
    await crearFilasQueFaltan(supabase, hoy);
    await crearCiclosQueFaltan(supabase, hoy, atletaId);
  } catch {
    // No bloquea el guardado.
  }
}

// ---------------------------------------------------------------------------
// Tarifas
// ---------------------------------------------------------------------------

export async function agregarTarifa(
  atletaId: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  exigirId(atletaId);
  const valores = valoresDe(formData);
  const r = validarCon(esquemaTarifa, valores);
  if (!r.ok) return { errores: r.errores, valores };

  const supabase = await clienteConSesion();
  const { error } = await supabase.from("tarifa").insert({ ...r.datos, atleta_id: atletaId });
  if (error) {
    if (error.code === "23505") return { errores: { vigente_desde: "Ya hay una tarifa desde esa fecha." }, valores };
    return { error: ERROR_GUARDAR, valores };
  }
  // Con la primera tarifa ya se pueden crear los ciclos de este atleta.
  try {
    await crearCiclosQueFaltan(supabase, hoyEnColombia(), atletaId);
  } catch {
    // Se crean al abrir la app.
  }
  refresh();
  return { ok: true };
}

/** Borra una tarifa. Los ciclos ya creados conservan su valor. */
export async function eliminarTarifa(id: string) {
  exigirId(id);
  const supabase = await clienteConSesion();
  const { error } = await supabase.from("tarifa").delete().eq("id", id);
  if (error) throw new Error(ERROR_GUARDAR);
  refresh();
}

// ---------------------------------------------------------------------------
// Ciclos
// ---------------------------------------------------------------------------

/** Edición manual del valor y el estado de un ciclo (acuerdos con el atleta). */
export async function editarCiclo(
  cicloId: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  exigirId(cicloId);
  const valores = valoresDe(formData);
  const r = validarCon(esquemaCiclo, valores);
  if (!r.ok) return { errores: r.errores, valores };
  const supabase = await clienteConSesion();
  const { error } = await supabase.from("ciclo_cobro").update(r.datos).eq("id", cicloId);
  if (error) return { error: ERROR_GUARDAR, valores };
  refresh();
  return { ok: true };
}

/** Quita la marca "en pausa" de un ciclo cuando el entrenador ya resolvió ese cobro. */
export async function quitarPausaDeCiclo(cicloId: string) {
  exigirId(cicloId);
  const supabase = await clienteConSesion();
  const { error } = await supabase.from("ciclo_cobro").update({ en_pausa: false }).eq("id", cicloId);
  if (error) throw new Error(ERROR_GUARDAR);
  refresh();
}

// ---------------------------------------------------------------------------
// Pagos
// ---------------------------------------------------------------------------

/**
 * Registra un pago y lo reparte entre los ciclos marcados ("ciclo") y los ciclos futuros
 * añadidos ("futuro", con su fecha de vencimiento), del más antiguo al más nuevo.
 * Los ciclos futuros se crean en este momento. Lo que sobre no se guarda como saldo a favor.
 */
export async function registrarPago(
  atletaId: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  exigirId(atletaId);
  const valores = valoresDe(formData);
  const r = validarCon(esquemaPago, valores);
  const elegidos = formData.getAll("ciclo").map(String).filter(esIdValido);
  const futuros = [...new Set(formData.getAll("futuro").map(String))].sort();
  if (!r.ok) return { errores: r.errores, valores };
  if (!elegidos.length && !futuros.length) {
    return { errores: { ciclos: "Marca al menos un ciclo o añade un ciclo futuro." }, valores };
  }

  const supabase = await clienteConSesion();
  const [atleta, tarifas, ciclos] = await Promise.all([
    supabase.from("atleta").select("fecha_base_cobro").eq("id", atletaId).single(),
    supabase.from("tarifa").select("valor_mensual, vigente_desde").eq("atleta_id", atletaId),
    supabase.from("ciclo_cobro").select("id, valor, fecha_vencimiento, estado").eq("atleta_id", atletaId),
  ]);
  if (atleta.error || tarifas.error || ciclos.error || !atleta.data) return { error: ERROR_GUARDAR, valores };

  // Los ciclos futuros deben ser fechas de cobro siguientes al último ciclo existente (o a hoy).
  const hoy = hoyEnColombia();
  const fechasExistentes = (ciclos.data ?? []).map((c) => c.fecha_vencimiento).sort();
  const ultima = fechasExistentes.at(-1);
  const desde = ultima && ultima > hoy ? ultima : hoy;
  const permitidas = new Set(siguientesFechasDeCobro(atleta.data.fecha_base_cobro, desde, MAX_CICLOS_FUTUROS));
  const nuevos: { atleta_id: string; fecha_vencimiento: string; valor: number }[] = [];
  for (const fecha of futuros) {
    if (!permitidas.has(fecha)) return { errores: { ciclos: "Hay un ciclo futuro con una fecha inválida." }, valores };
    const valor = tarifaVigente(tarifas.data ?? [], fecha);
    if (valor === null) {
      return { errores: { ciclos: "Para añadir ciclos futuros, el atleta necesita una tarifa vigente." }, valores };
    }
    nuevos.push({ atleta_id: atletaId, fecha_vencimiento: fecha, valor });
  }

  // 1. Crear los ciclos futuros.
  let creados: { id: string; valor: number; fecha_vencimiento: string; estado: string }[] = [];
  if (nuevos.length) {
    const { data, error } = await supabase.from("ciclo_cobro").insert(nuevos).select("id, valor, fecha_vencimiento, estado");
    if (error || !data) return { error: ERROR_GUARDAR, valores };
    creados = data;
  }
  const deshacerFuturos = async () => {
    if (creados.length) await supabase.from("ciclo_cobro").delete().in("id", creados.map((c) => c.id));
  };

  // 2. Guardar el pago.
  const { data: pago, error: errorPago } = await supabase
    .from("pago")
    .insert({ ...r.datos, atleta_id: atletaId })
    .select("id")
    .single();
  if (errorPago || !pago) {
    await deshacerFuturos();
    return { error: ERROR_GUARDAR, valores };
  }

  // 3. Repartirlo entre los ciclos, del más antiguo al más nuevo, según su saldo actual.
  const delAtleta = (ciclos.data ?? []).filter((c) => elegidos.includes(c.id));
  const { data: previas, error: errorPrevias } = await supabase
    .from("pago_ciclo")
    .select("ciclo_id, monto_asignado, pago:pago_id (fecha)")
    .in("ciclo_id", delAtleta.length ? delAtleta.map((c) => c.id) : ["00000000-0000-0000-0000-000000000000"]);
  if (errorPrevias) {
    await supabase.from("pago").delete().eq("id", pago.id);
    await deshacerFuturos();
    return { error: ERROR_GUARDAR, valores };
  }
  const objetivo = [...delAtleta, ...creados]
    .sort((a, b) => a.fecha_vencimiento.localeCompare(b.fecha_vencimiento))
    .map((c) => {
      const asignado = (previas ?? []).filter((p) => p.ciclo_id === c.id);
      const { saldo } = calcularEstadoCiclo(
        { valor: Number(c.valor), fecha_vencimiento: c.fecha_vencimiento },
        asignado.map((p) => ({ monto: Number(p.monto_asignado), fecha_pago: p.pago?.fecha ?? "" })),
      );
      return { id: c.id, saldo };
    });
  const { asignaciones, sobrante } = repartirPago(r.datos.monto, objetivo);

  if (asignaciones.length) {
    const { error } = await supabase
      .from("pago_ciclo")
      .insert(asignaciones.map((a) => ({ pago_id: pago.id, ciclo_id: a.ciclo_id, monto_asignado: a.monto })));
    if (error) {
      await supabase.from("pago").delete().eq("id", pago.id);
      await deshacerFuturos();
      return { error: ERROR_GUARDAR, valores };
    }
  }

  // 4. Actualizar el estado de los ciclos tocados.
  try {
    await recalcularCiclos(supabase, asignaciones.map((a) => a.ciclo_id));
  } catch {
    // El pago quedó guardado; el estado se puede corregir a mano o al registrar otro pago.
  }

  redirect(`/atletas/${atletaId}?pago=registrado${sobrante > 0 ? `&sobrante=${sobrante}` : ""}#pagos`);
}

/** Borra un pago (para corregir errores) y recalcula los ciclos que cubría. */
export async function eliminarPago(pagoId: string) {
  exigirId(pagoId);
  const supabase = await clienteConSesion();
  const { data: asignaciones, error: e1 } = await supabase.from("pago_ciclo").select("ciclo_id").eq("pago_id", pagoId);
  if (e1) throw new Error(ERROR_GUARDAR);
  const { error } = await supabase.from("pago").delete().eq("id", pagoId);
  if (error) throw new Error(ERROR_GUARDAR);
  await recalcularCiclos(supabase, (asignaciones ?? []).map((a) => a.ciclo_id));
  refresh();
}

// ---------------------------------------------------------------------------
// Pausas, reanudación y reactivación
// ---------------------------------------------------------------------------

export async function pausarAtleta(
  atletaId: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  exigirId(atletaId);
  const valores = valoresDe(formData);
  const r = validarCon(esquemaPausa, valores);
  if (!r.ok) return { errores: r.errores, valores };

  const supabase = await clienteConSesion();
  const { error } = await supabase.from("pausa").insert({ ...r.datos, atleta_id: atletaId });
  if (error) {
    if (error.code === "23505") return { error: "Este atleta ya tiene una pausa abierta.", valores };
    return { error: ERROR_GUARDAR, valores };
  }
  const { error: errorEstado } = await supabase.from("atleta").update({ estado: "pausado" }).eq("id", atletaId);
  if (errorEstado) return { error: ERROR_GUARDAR, valores };

  // Los ciclos del mes de la pausa en adelante quedan "en pausa": el entrenador los resuelve con el atleta.
  const { data: ciclos } = await supabase.from("ciclo_cobro").select("id, fecha_vencimiento").eq("atleta_id", atletaId);
  const marcar = ciclosAMarcarEnPausa(ciclos ?? [], r.datos.fecha_pausa);
  if (marcar.length) await supabase.from("ciclo_cobro").update({ en_pausa: true }).in("id", marcar);

  refresh();
  return { ok: true };
}

export async function reanudarAtleta(
  atletaId: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  exigirId(atletaId);
  const valores = valoresDe(formData);
  const r = validarCon(esquemaReanudar, valores);
  if (!r.ok) return { errores: r.errores, valores };

  const supabase = await clienteConSesion();
  const { data: abierta } = await supabase
    .from("pausa")
    .select("id, fecha_pausa")
    .eq("atleta_id", atletaId)
    .is("fecha_reanudacion", null)
    .maybeSingle();
  if (abierta && r.datos.fecha_reanudacion < abierta.fecha_pausa) {
    return { errores: { fecha_reanudacion: "No puede ser antes de la fecha de la pausa." }, valores };
  }
  if (abierta) {
    const { error } = await supabase
      .from("pausa")
      .update({ fecha_reanudacion: r.datos.fecha_reanudacion })
      .eq("id", abierta.id);
    if (error) return { error: ERROR_GUARDAR, valores };
  }
  const { error } = await supabase
    .from("atleta")
    .update({ estado: "activo", fecha_base_cobro: r.datos.nueva_fecha_cobro })
    .eq("id", atletaId);
  if (error) return { error: ERROR_GUARDAR, valores };

  await prepararAtletaActivo(supabase, atletaId);
  refresh();
  return { ok: true };
}
