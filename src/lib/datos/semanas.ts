import "server-only";
import { clienteConSesion } from "./sesion";
import { lunesDeLaSemana, type FechaISO } from "@/lib/fechas";
import { atletasSinFila } from "@/lib/semanas";

type Cliente = Awaited<ReturnType<typeof clienteConSesion>>;

/**
 * Crea las filas de la semana en curso que falten (una por atleta activo).
 * Se llama al abrir la app y al activar o reanudar un atleta. Repetirla no duplica:
 * además del cálculo, la base tiene unique (atleta_id, semana_inicio).
 */
export async function crearFilasQueFaltan(supabase: Cliente, hoy: FechaISO) {
  const lunes = lunesDeLaSemana(hoy);
  const [atletas, filas] = await Promise.all([
    supabase.from("atleta").select("id, estado").eq("estado", "activo"),
    supabase.from("semana_control").select("atleta_id").eq("semana_inicio", lunes),
  ]);
  const error = atletas.error ?? filas.error;
  if (error) throw new Error(`No se pudo preparar la semana: ${error.message}`);

  const faltan = atletasSinFila(atletas.data ?? [], (filas.data ?? []).map((f) => f.atleta_id));
  if (faltan.length) {
    const { error: errorCrear } = await supabase
      .from("semana_control")
      .upsert(
        faltan.map((atleta_id) => ({ atleta_id, semana_inicio: lunes })),
        { onConflict: "atleta_id,semana_inicio", ignoreDuplicates: true },
      );
    if (errorCrear) throw new Error(`No se pudo preparar la semana: ${errorCrear.message}`);
  }
  return lunes;
}

/**
 * Filas de una semana con el nombre y estado del atleta, por nombre.
 * En la semana en curso solo se muestran los atletas activos (pausar o inactivar
 * saca al atleta del control semanal); en semanas pasadas se muestra todo lo registrado.
 */
export async function filasDeSemana(lunes: FechaISO, esSemanaActual: boolean) {
  const supabase = await clienteConSesion();
  const { data, error } = await supabase
    .from("semana_control")
    .select("*, atleta:atleta_id (id, nombre, estado)")
    .eq("semana_inicio", lunes);
  if (error) throw new Error(`No se pudo cargar la semana: ${error.message}`);
  return (data ?? [])
    .filter((f) => f.atleta && (!esSemanaActual || f.atleta.estado === "activo"))
    .sort((a, b) => a.atleta!.nombre.localeCompare(b.atleta!.nombre, "es"));
}

export type FilaSemana = Awaited<ReturnType<typeof filasDeSemana>>[number];
