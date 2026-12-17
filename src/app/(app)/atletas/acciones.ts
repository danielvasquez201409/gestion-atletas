"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { clienteConSesion } from "@/lib/datos/sesion";
import { esIdValido } from "@/lib/datos/atletas";
import { insertarAtletaNuevo } from "@/lib/datos/crear-atleta";
import {
  esquemaLesion,
  esquemaObjetivo,
  validarAtleta,
  validarCon,
  validarMedida,
} from "@/lib/validacion/atleta";
import { valoresDe, type EstadoFormulario } from "@/lib/validacion/formulario";
import { ESTADOS_LESION } from "@/lib/opciones";
import { nombreCoincide } from "@/lib/borrado";
import { guardarTest } from "@/lib/datos/tests";
import { hoyEnColombia } from "@/lib/fechas";

const ERROR_GUARDAR = "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.";

function exigirId(id: string) {
  if (!esIdValido(id)) throw new Error("Identificador inválido.");
}

// ---------------------------------------------------------------------------
// Atleta
// ---------------------------------------------------------------------------

export async function crearAtleta(_previo: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const valores = valoresDe(formData);
  const supabase = await clienteConSesion();
  const r = await insertarAtletaNuevo(supabase, valores);
  if ("estado" in r) return r.estado;
  // Si fallaron las medidas, el atleta ya quedó creado: se completan desde su ficha.
  redirect(r.fallaronMedidas ? `/atletas/${r.id}?aviso=medidas` : `/atletas/${r.id}`);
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

/**
 * Borra el atleta y, en cascada, todo su historial (medidas, carreras, semanas, tarifas, ciclos y pagos).
 * Exige el nombre escrito también aquí, porque una acción se puede llamar con un POST directo.
 */
export async function borrarAtleta(id: string, nombreEscrito: string) {
  exigirId(id);
  const supabase = await clienteConSesion();
  const { data: atleta } = await supabase.from("atleta").select("nombre").eq("id", id).maybeSingle();
  if (!atleta || !nombreCoincide(nombreEscrito, atleta.nombre)) throw new Error("El nombre no coincide.");
  const { data: conFotos } = await supabase.from("test_atleta").select("fotos").eq("atleta_id", id).not("fotos", "is", null);
  const { data: graficos } = await supabase.from("analisis_cuadrantes").select("imagen").eq("atleta_id", id).not("imagen", "is", null);
  const { error } = await supabase.from("atleta").delete().eq("id", id);
  if (error) throw new Error(ERROR_GUARDAR);
  await borrarFotos([...(conFotos?.flatMap((t) => t.fotos ?? []) ?? []), ...(graficos?.flatMap((g) => (g.imagen ? [g.imagen] : [])) ?? [])]);
}

/** Borra fotos de análisis del espacio "analisis" (si falla, quedan huérfanas pero no se ven en la app). */
async function borrarFotos(rutas: string[]) {
  if (!rutas.length) return;
  const supabase = await clienteConSesion();
  await supabase.storage.from("analisis").remove(rutas);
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
/** Test de velocidad crítica desde las zonas de natación: se guarda como test y como ritmo umbral. */
export async function registrarTestCss(
  atletaId: string,
  previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  formData.set("tipo", "css");
  return registrarTest(atletaId, previo, formData);
}

// ---------------------------------------------------------------------------
// Tests (CSS, FTP, 5 km y técnicos)
// ---------------------------------------------------------------------------

export async function registrarTest(
  atletaId: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  exigirId(atletaId);
  const supabase = await clienteConSesion();
  const r = await guardarTest(supabase, atletaId, valoresDe(formData), hoyEnColombia());
  if (r.ok) refresh();
  return r;
}

/** Borra un test y, si lo creó, su valor en el historial de umbrales. */
export async function eliminarTest(id: string) {
  exigirId(id);
  const supabase = await clienteConSesion();
  const { data: test } = await supabase.from("test_atleta").select("medida_id, fotos").eq("id", id).maybeSingle();
  const { error } = await supabase.from("test_atleta").delete().eq("id", id);
  if (error) throw new Error(ERROR_GUARDAR);
  if (test?.medida_id) await supabase.from("medida_atleta").delete().eq("id", test.medida_id);
  await borrarFotos(test?.fotos ?? []);
  refresh();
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
