"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { clienteConSesion } from "@/lib/datos/sesion";
import { esIdValido } from "@/lib/datos/atletas";
import { crearFilasQueFaltan } from "@/lib/datos/semanas";
import { hoyEnColombia } from "@/lib/fechas";
import {
  esquemaLesion,
  esquemaObjetivo,
  validarAtleta,
  validarCon,
  validarMedida,
  validarMedidasIniciales,
  validarTestCssFormulario,
} from "@/lib/validacion/atleta";
import { valoresDe, type EstadoFormulario } from "@/lib/validacion/formulario";
import { ESTADOS_LESION } from "@/lib/opciones";

const ERROR_GUARDAR = "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.";

/** Da fila en el control semanal de esta semana. Si falla, se crea la próxima vez que se abra la app. */
async function prepararSemana(supabase: Awaited<ReturnType<typeof clienteConSesion>>) {
  try {
    await crearFilasQueFaltan(supabase, hoyEnColombia());
  } catch {
    // No bloquea el guardado del atleta.
  }
}

function exigirId(id: string) {
  if (!esIdValido(id)) throw new Error("Identificador inválido.");
}

// ---------------------------------------------------------------------------
// Atleta
// ---------------------------------------------------------------------------

export async function crearAtleta(_previo: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const valores = valoresDe(formData);
  const atleta = validarAtleta(valores);
  const medidas = validarMedidasIniciales(valores);
  if (!atleta.ok || !medidas.ok) {
    return {
      errores: { ...(atleta.ok ? {} : atleta.errores), ...(medidas.ok ? {} : medidas.errores) },
      valores,
    };
  }

  const supabase = await clienteConSesion();
  const { data, error } = await supabase
    .from("atleta")
    .insert({ ...atleta.datos, fecha_base_cobro: atleta.datos.fecha_inicio })
    .select("id")
    .single();
  if (error || !data) return { error: ERROR_GUARDAR, valores };
  await prepararSemana(supabase);

  if (medidas.datos.length) {
    const hoy = hoyEnColombia();
    const { error: errorMedidas } = await supabase
      .from("medida_atleta")
      .insert(medidas.datos.map((m) => ({ ...m, atleta_id: data.id, fecha: hoy })));
    if (errorMedidas) {
      // El atleta ya quedó creado: llevar a su ficha para completar las medidas allí.
      redirect(`/atletas/${data.id}?aviso=medidas`);
    }
  }

  redirect(`/atletas/${data.id}`);
}

export async function actualizarAtleta(
  id: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  exigirId(id);
  const valores = valoresDe(formData);
  const atleta = validarAtleta(valores);
  if (!atleta.ok) return { errores: atleta.errores, valores };

  const supabase = await clienteConSesion();
  const { data: actual, error: errorLectura } = await supabase
    .from("atleta")
    .select("fecha_inicio, fecha_base_cobro")
    .eq("id", id)
    .single();
  if (errorLectura || !actual) return { error: ERROR_GUARDAR, valores };

  // Si el día de cobro todavía es la fecha de inicio (nunca se reanudó una pausa),
  // cambiar la fecha de inicio también cambia el día de cobro.
  const fecha_base_cobro =
    actual.fecha_base_cobro === actual.fecha_inicio ? atleta.datos.fecha_inicio : actual.fecha_base_cobro;

  const { error } = await supabase
    .from("atleta")
    .update({ ...atleta.datos, fecha_base_cobro })
    .eq("id", id);
  if (error) return { error: ERROR_GUARDAR, valores };

  redirect(`/atletas/${id}`);
}

/**
 * Inactivar: conserva el historial, pero sale del tablero, del control semanal y de los cobros.
 * Reactivar pide una nueva fecha de cobro y está en pagos/acciones.ts (reanudarAtleta).
 */
export async function inactivarAtleta(id: string) {
  exigirId(id);
  const supabase = await clienteConSesion();
  const { error } = await supabase.from("atleta").update({ estado: "inactivo" }).eq("id", id);
  if (error) throw new Error(ERROR_GUARDAR);
  refresh();
}

// ---------------------------------------------------------------------------
// Medidas (peso, estatura y umbrales con historial)
// ---------------------------------------------------------------------------

export async function registrarMedida(
  atletaId: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  exigirId(atletaId);
  const valores = valoresDe(formData);
  const r = validarMedida(valores);
  if (!r.ok) return { errores: r.errores, valores };

  const supabase = await clienteConSesion();
  const { error } = await supabase.from("medida_atleta").insert({ ...r.datos, atleta_id: atletaId });
  if (error) return { error: ERROR_GUARDAR, valores };
  refresh();
  return { ok: true };
}

/** Test de velocidad crítica de nado: calcula la CSS y la guarda como ritmo umbral de natación. */
export async function registrarTestCss(
  atletaId: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  exigirId(atletaId);
  const valores = valoresDe(formData);
  const r = validarTestCssFormulario(valores);
  if (!r.ok) return { errores: r.errores, valores };

  const supabase = await clienteConSesion();
  const { error } = await supabase.from("medida_atleta").insert({ ...r.datos, atleta_id: atletaId });
  if (error) return { error: ERROR_GUARDAR, valores };
  refresh();
  return { ok: true };
}

export async function eliminarMedida(id: string) {
  exigirId(id);
  const supabase = await clienteConSesion();
  const { error } = await supabase.from("medida_atleta").delete().eq("id", id);
  if (error) throw new Error(ERROR_GUARDAR);
  refresh();
}

// ---------------------------------------------------------------------------
// Objetivos
// ---------------------------------------------------------------------------

export async function crearObjetivo(
  atletaId: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  exigirId(atletaId);
  const valores = valoresDe(formData);
  const r = validarCon(esquemaObjetivo, valores);
  if (!r.ok) return { errores: r.errores, valores };

  const supabase = await clienteConSesion();
  if (r.datos.principal) {
    // Solo puede haber un objetivo principal por atleta.
    const { error } = await supabase.from("objetivo").update({ principal: false }).eq("atleta_id", atletaId);
    if (error) return { error: ERROR_GUARDAR, valores };
  }
  const { error } = await supabase.from("objetivo").insert({ ...r.datos, atleta_id: atletaId });
  if (error) return { error: ERROR_GUARDAR, valores };
  refresh();
  return { ok: true };
}

export async function marcarObjetivoPrincipal(id: string, atletaId: string) {
  exigirId(id);
  exigirId(atletaId);
  const supabase = await clienteConSesion();
  const quitar = await supabase.from("objetivo").update({ principal: false }).eq("atleta_id", atletaId);
  if (quitar.error) throw new Error(ERROR_GUARDAR);
  const poner = await supabase.from("objetivo").update({ principal: true }).eq("id", id).eq("atleta_id", atletaId);
  if (poner.error) throw new Error(ERROR_GUARDAR);
  refresh();
}

export async function eliminarObjetivo(id: string) {
  exigirId(id);
  const supabase = await clienteConSesion();
  const { error } = await supabase.from("objetivo").delete().eq("id", id);
  if (error) throw new Error(ERROR_GUARDAR);
  refresh();
}

// ---------------------------------------------------------------------------
// Lesiones
// ---------------------------------------------------------------------------

export async function crearLesion(
  atletaId: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  exigirId(atletaId);
  const valores = valoresDe(formData);
  const r = validarCon(esquemaLesion, valores);
  if (!r.ok) return { errores: r.errores, valores };

  const supabase = await clienteConSesion();
  const { error } = await supabase.from("lesion").insert({ ...r.datos, atleta_id: atletaId });
  if (error) return { error: ERROR_GUARDAR, valores };
  refresh();
  return { ok: true };
}

export async function cambiarEstadoLesion(id: string, estado: string) {
  exigirId(id);
  if (!ESTADOS_LESION.some((e) => e.valor === estado)) throw new Error("Estado inválido.");
  const supabase = await clienteConSesion();
  const { error } = await supabase.from("lesion").update({ estado }).eq("id", id);
  if (error) throw new Error(ERROR_GUARDAR);
  refresh();
}

export async function eliminarLesion(id: string) {
  exigirId(id);
  const supabase = await clienteConSesion();
  const { error } = await supabase.from("lesion").delete().eq("id", id);
  if (error) throw new Error(ERROR_GUARDAR);
  refresh();
}
