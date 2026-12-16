import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { clienteConSesion } from "./sesion";
import type { Database, Tables } from "@/lib/supabase/tipos-bd";
import { TESTS, TIPOS_TEST, validarTest, type TipoTest } from "@/lib/tests";
import type { EstadoFormulario } from "@/lib/validacion/formulario";
import type { FechaISO } from "@/lib/fechas";

export type TestAtleta = Tables<"test_atleta"> & { tipo: TipoTest };

/** Todos los tests de un atleta, del más reciente al más antiguo. */
export async function testsDeAtleta(atletaId: string): Promise<TestAtleta[]> {
  const supabase = await clienteConSesion();
  const { data, error } = await supabase
    .from("test_atleta")
    .select("*")
    .eq("atleta_id", atletaId)
    .order("fecha", { ascending: false })
    .order("creado_en", { ascending: false });
  if (error) throw new Error("No se pudieron leer los tests.");
  return data as TestAtleta[];
}

export type FilaControlTests = {
  id: string;
  nombre: string;
  ultimos: Record<TipoTest, FechaISO | null>;
};

/** Para la vista general: cada atleta activo con la fecha de su último test de cada tipo. */
export async function controlDeTests(): Promise<FilaControlTests[]> {
  const supabase = await clienteConSesion();
  const [atletas, tests] = await Promise.all([
    supabase.from("atleta").select("id, nombre").eq("estado", "activo").order("nombre"),
    supabase.from("test_atleta").select("atleta_id, tipo, fecha").order("fecha", { ascending: false }),
  ]);
  if (atletas.error || tests.error) throw new Error("No se pudieron leer los tests.");

  const filas = new Map<string, FilaControlTests>(
    atletas.data.map((a) => [
      a.id,
      { id: a.id, nombre: a.nombre, ultimos: Object.fromEntries(TIPOS_TEST.map((t) => [t, null])) as FilaControlTests["ultimos"] },
    ]),
  );
  for (const t of tests.data) {
    const fila = filas.get(t.atleta_id);
    const tipo = t.tipo as TipoTest;
    // Vienen ordenados por fecha: el primero de cada tipo es el último que se hizo.
    if (fila && tipo in fila.ultimos && fila.ultimos[tipo] === null) fila.ultimos[tipo] = t.fecha;
  }
  return [...filas.values()];
}

/**
 * Guarda un test. Si es de CSS o FTP, crea también el umbral en el historial de medidas
 * (con la fecha del test) y lo enlaza, para borrarlo junto con el test.
 */
export async function guardarTest(
  supabase: SupabaseClient<Database>,
  atletaId: string,
  valores: Record<string, string>,
  hoy: FechaISO,
): Promise<EstadoFormulario> {
  const r = validarTest(valores, hoy);
  if (!r.ok) return { errores: r.errores, valores };
  const { datos } = r;
  const error = { error: "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.", valores };

  let medidaId: string | null = null;
  const umbral = TESTS[datos.tipo].actualiza;
  if (umbral && datos.resultado !== null) {
    const { data, error: e } = await supabase
      .from("medida_atleta")
      .insert({ atleta_id: atletaId, tipo: umbral, valor: datos.resultado, fecha: datos.fecha })
      .select("id")
      .single();
    if (e) return error;
    medidaId = data.id;
  }

  const { error: e } = await supabase.from("test_atleta").insert({ ...datos, atleta_id: atletaId, medida_id: medidaId });
  if (e) {
    if (medidaId) await supabase.from("medida_atleta").delete().eq("id", medidaId);
    return error;
  }
  return { ok: true };
}
