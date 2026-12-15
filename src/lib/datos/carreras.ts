import "server-only";
import { clienteConSesion } from "./sesion";
import { esIdValido } from "./atletas";
import type { Tables } from "@/lib/supabase/tipos-bd";
import type { Segmento } from "@/lib/opciones";

export type Carrera = Tables<"carrera">;
export type SegmentoCarrera = Tables<"carrera_segmento"> & { segmento: Segmento };

export type FiltrosCarreras = {
  atletaId?: string;
  tipo?: string;
  desde?: string;
  hasta?: string;
};

const COLUMNAS_LISTA =
  "id, nombre, fecha, tipo, distancia, lugar, estado, resultado, posicion_categoria, posicion_general, atleta:atleta_id (id, nombre)";

/** Lista general de carreras con filtros, de la más reciente a la más antigua. */
export async function listarCarreras(filtros: FiltrosCarreras) {
  const supabase = await clienteConSesion();
  let consulta = supabase
    .from("carrera")
    .select(COLUMNAS_LISTA)
    .order("fecha", { ascending: false })
    .order("nombre");

  if (filtros.atletaId && esIdValido(filtros.atletaId)) consulta = consulta.eq("atleta_id", filtros.atletaId);
  if (filtros.tipo) consulta = consulta.eq("tipo", filtros.tipo);
  if (filtros.desde) consulta = consulta.gte("fecha", filtros.desde);
  if (filtros.hasta) consulta = consulta.lte("fecha", filtros.hasta);

  const { data, error } = await consulta;
  if (error) throw new Error(`No se pudo cargar la lista de carreras: ${error.message}`);
  return data;
}

export type CarreraEnLista = Awaited<ReturnType<typeof listarCarreras>>[number];

/** Una carrera con su atleta y sus segmentos. null si no existe. */
export async function obtenerCarrera(id: string) {
  if (!esIdValido(id)) return null;
  const supabase = await clienteConSesion();
  const [carrera, segmentos] = await Promise.all([
    supabase.from("carrera").select("*, atleta:atleta_id (id, nombre)").eq("id", id).maybeSingle(),
    supabase.from("carrera_segmento").select("*").eq("carrera_id", id),
  ]);
  const error = carrera.error ?? segmentos.error;
  if (error) throw new Error(`No se pudo cargar la carrera: ${error.message}`);
  if (!carrera.data) return null;
  return { ...carrera.data, segmentos: (segmentos.data ?? []) as SegmentoCarrera[] };
}

export type DetalleCarrera = NonNullable<Awaited<ReturnType<typeof obtenerCarrera>>>;

/** Atletas para elegir en el formulario y en el filtro (activos y pausados primero). */
export async function opcionesDeAtletas() {
  const supabase = await clienteConSesion();
  const { data, error } = await supabase.from("atleta").select("id, nombre, estado").order("nombre");
  if (error) throw new Error(`No se pudo cargar la lista de atletas: ${error.message}`);
  return data;
}

export type OpcionAtleta = Awaited<ReturnType<typeof opcionesDeAtletas>>[number];
