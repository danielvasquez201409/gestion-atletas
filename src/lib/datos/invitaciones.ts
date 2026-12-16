import "server-only";
import { clienteConSesion } from "@/lib/datos/sesion";
import { esIdValido } from "@/lib/datos/atletas";

/** Invitaciones de registro para la pantalla del entrenador (sin las respuestas completas). */
export async function listarInvitaciones() {
  const supabase = await clienteConSesion();
  const { data, error } = await supabase
    .from("invitacion")
    .select("id, nombre, estado, creada_en, vence_en, respondida_en, atleta_id, nombre_respuesta:respuestas->>nombre")
    .in("estado", ["pendiente", "respondida", "aceptada"])
    .order("creada_en", { ascending: false })
    .limit(60);
  if (error) throw new Error("No se pudieron leer las invitaciones.");
  const ahora = Date.now();
  return data.map((i) => ({ ...i, vencida: new Date(i.vence_en).getTime() <= ahora }));
}

/** Cuántos registros esperan revisión (para avisar en Atletas). */
export async function contarRegistrosPorRevisar(): Promise<number> {
  const supabase = await clienteConSesion();
  const { count } = await supabase
    .from("invitacion")
    .select("id", { count: "exact", head: true })
    .eq("estado", "respondida");
  return count ?? 0;
}

/** Una invitación con sus respuestas, para revisarla. */
export async function obtenerInvitacion(id: string) {
  if (!esIdValido(id)) return null;
  const supabase = await clienteConSesion();
  const { data } = await supabase
    .from("invitacion")
    .select("id, nombre, estado, respuestas, respondida_en, atleta_id")
    .eq("id", id)
    .maybeSingle();
  return data;
}
