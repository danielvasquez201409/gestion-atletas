"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { clienteConSesion } from "@/lib/datos/sesion";
import { esIdValido } from "@/lib/datos/atletas";
import { aIntervalo } from "@/lib/tiempos";
import { validarCarrera, type DatosCarrera } from "@/lib/validacion/carrera";
import { valoresDe, type EstadoFormulario } from "@/lib/validacion/formulario";

const ERROR_GUARDAR = "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.";

function exigirId(id: string) {
  if (!esIdValido(id)) throw new Error("Identificador inválido.");
}

function filaCarrera({ carrera }: DatosCarrera) {
  return { ...carrera, resultado: carrera.resultado === null ? null : aIntervalo(carrera.resultado) };
}

type Cliente = Awaited<ReturnType<typeof clienteConSesion>>;

/** Deja en la base exactamente los segmentos escritos en el formulario. */
async function guardarSegmentos(supabase: Cliente, carreraId: string, segmentos: DatosCarrera["segmentos"]) {
  const escritos = segmentos.map((s) => s.segmento);
  let borrar = supabase.from("carrera_segmento").delete().eq("carrera_id", carreraId);
  if (escritos.length) borrar = borrar.not("segmento", "in", `(${escritos.join(",")})`);
  const borrado = await borrar;
  if (borrado.error) return false;
  if (!segmentos.length) return true;
  const { error } = await supabase.from("carrera_segmento").upsert(
    segmentos.map((s) => ({ carrera_id: carreraId, segmento: s.segmento, tiempo: aIntervalo(s.segundos) })),
    { onConflict: "carrera_id,segmento" },
  );
  return !error;
}

export async function crearCarrera(_previo: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const valores = valoresDe(formData);
  const r = validarCarrera(valores);
  if (!r.ok) return { errores: r.errores, valores };

  const supabase = await clienteConSesion();
  const { data, error } = await supabase.from("carrera").insert(filaCarrera(r.datos)).select("id").single();
  if (error || !data) return { error: ERROR_GUARDAR, valores };

  if (!(await guardarSegmentos(supabase, data.id, r.datos.segmentos))) {
    // La carrera ya quedó creada: llevar a editarla para completar los tiempos.
    redirect(`/carreras/${data.id}/editar?aviso=segmentos`);
  }
  redirect(`/carreras/${data.id}`);
}

export async function actualizarCarrera(
  id: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  exigirId(id);
  const valores = valoresDe(formData);
  const r = validarCarrera(valores);
  if (!r.ok) return { errores: r.errores, valores };

  const supabase = await clienteConSesion();
  const { error } = await supabase.from("carrera").update(filaCarrera(r.datos)).eq("id", id);
  if (error) return { error: ERROR_GUARDAR, valores };
  if (!(await guardarSegmentos(supabase, id, r.datos.segmentos))) {
    return { error: "Se guardó la carrera, pero no los tiempos por segmento. Inténtalo de nuevo.", valores };
  }
  redirect(`/carreras/${id}`);
}

/** Borra la carrera y sus segmentos. La pantalla navega después a la lista. */
export async function eliminarCarrera(id: string) {
  exigirId(id);
  const supabase = await clienteConSesion();
  const { error } = await supabase.from("carrera").delete().eq("id", id);
  if (error) throw new Error(ERROR_GUARDAR);
  refresh();
}
