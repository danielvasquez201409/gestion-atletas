import "server-only";
import { clienteConSesion } from "./sesion";
import type { Tables } from "@/lib/supabase/tipos-bd";
import type { TipoMedida } from "@/lib/medidas";

export type Atleta = Tables<"atleta">;
export type Medida = Tables<"medida_atleta"> & { tipo: TipoMedida };
export type Objetivo = Tables<"objetivo">;
export type Lesion = Tables<"lesion">;

export type FiltroEstado = "activos" | "inactivos" | "todos";

export type AtletaEnLista = Pick<
  Atleta,
  "id" | "nombre" | "estado" | "disciplina_principal" | "nivel" | "fecha_inicio" | "contacto"
>;

const PATRON_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const esIdValido = (id: string) => PATRON_UUID.test(id);

/** Lista de atletas para la pantalla Atletas. "activos" incluye a los pausados. */
export async function listarAtletas({ texto, estado }: { texto?: string; estado: FiltroEstado }) {
  const supabase = await clienteConSesion();
  let consulta = supabase
    .from("atleta")
    .select("id, nombre, estado, disciplina_principal, nivel, fecha_inicio, contacto")
    .order("nombre");

  if (estado === "activos") consulta = consulta.in("estado", ["activo", "pausado"]);
  if (estado === "inactivos") consulta = consulta.eq("estado", "inactivo");

  const busqueda = texto?.trim().replace(/[%_,()]/g, " ");
  if (busqueda) consulta = consulta.ilike("nombre", `%${busqueda}%`);

  const { data, error } = await consulta;
  if (error) throw new Error(`No se pudo cargar la lista de atletas: ${error.message}`);
  return data as AtletaEnLista[];
}

/** Todo lo que muestra la ficha de un atleta. null si no existe. */
export async function obtenerFicha(id: string) {
  if (!esIdValido(id)) return null;
  const supabase = await clienteConSesion();

  const [atleta, medidas, objetivos, lesiones, carreras, semanas] = await Promise.all([
    supabase.from("atleta").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("medida_atleta")
      .select("*")
      .eq("atleta_id", id)
      .order("fecha", { ascending: false })
      .order("creado_en", { ascending: false }),
    supabase
      .from("objetivo")
      .select("*")
      .eq("atleta_id", id)
      .order("principal", { ascending: false })
      .order("fecha_objetivo", { ascending: true, nullsFirst: false }),
    supabase.from("lesion").select("*").eq("atleta_id", id).order("fecha", { ascending: false, nullsFirst: false }),
    // Histórico de carreras en orden cronológico.
    supabase
      .from("carrera")
      .select("id, nombre, fecha, tipo, distancia, estado, resultado, posicion_categoria, posicion_general")
      .eq("atleta_id", id)
      .order("fecha", { ascending: true }),
    // Historial semanal: las últimas 12 semanas, la más reciente primero.
    supabase
      .from("semana_control")
      .select("id, semana_inicio, analizada, fecha_analisis, planeada, fecha_plan, nota")
      .eq("atleta_id", id)
      .order("semana_inicio", { ascending: false })
      .limit(12),
  ]);

  const error = atleta.error ?? medidas.error ?? objetivos.error ?? lesiones.error ?? carreras.error ?? semanas.error;
  if (error) throw new Error(`No se pudo cargar la ficha: ${error.message}`);
  if (!atleta.data) return null;

  return {
    atleta: atleta.data,
    medidas: (medidas.data ?? []) as Medida[],
    objetivos: objetivos.data ?? [],
    lesiones: lesiones.data ?? [],
    carreras: carreras.data ?? [],
    semanas: semanas.data ?? [],
  };
}

export type Ficha = NonNullable<Awaited<ReturnType<typeof obtenerFicha>>>;

/** Cuánto historial se pierde al borrar un atleta (para la confirmación). */
export async function resumenParaBorrar(id: string) {
  const supabase = await clienteConSesion();
  const contar = async (tabla: "carrera" | "semana_control" | "medida_atleta" | "test_atleta" | "analisis_cuadrantes") => {
    const { count } = await supabase.from(tabla).select("id", { count: "exact", head: true }).eq("atleta_id", id);
    return count ?? 0;
  };
  const [carreras, semanas, medidas, tests, cuadrantes, pagos] = await Promise.all([
    contar("carrera"),
    contar("semana_control"),
    contar("medida_atleta"),
    contar("test_atleta"),
    contar("analisis_cuadrantes"),
    supabase.from("pago").select("monto").eq("atleta_id", id),
  ]);
  const montos = pagos.data ?? [];
  return {
    carreras,
    semanas,
    medidas,
    tests,
    cuadrantes,
    pagos: montos.length,
    totalPagado: montos.reduce((suma, p) => suma + p.monto, 0),
  };
}

export type ResumenBorrado = Awaited<ReturnType<typeof resumenParaBorrar>>;
