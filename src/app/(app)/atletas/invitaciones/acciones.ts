"use server";

import { headers } from "next/headers";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { clienteConSesion } from "@/lib/datos/sesion";
import { esIdValido } from "@/lib/datos/atletas";
import { insertarAtletaNuevo } from "@/lib/datos/crear-atleta";
import { huellaToken, nuevoToken, venceEn } from "@/lib/invitaciones";
import { valoresDe, type EstadoFormulario } from "@/lib/validacion/formulario";

export type EstadoEnlace = { enlace?: string; error?: string };

/** Dirección pública de la app (la de Netlify o la local), tomada de la solicitud. */
async function origen(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}

/** Crea una invitación y devuelve su enlace. El enlace solo se muestra esta vez. */
export async function crearInvitacion(_previo: EstadoEnlace, formData: FormData): Promise<EstadoEnlace> {
  const nombre = String(formData.get("nombre") ?? "").trim().slice(0, 120) || null;
  const supabase = await clienteConSesion();
  const token = nuevoToken();
  const { error } = await supabase
    .from("invitacion")
    .insert({ nombre, token_hash: huellaToken(token), vence_en: venceEn() });
  if (error) return { error: "No se pudo crear el enlace. Inténtalo de nuevo." };
  refresh();
  return { enlace: `${await origen()}/registro/${token}` };
}

/** Genera un enlace nuevo para una invitación pendiente (el anterior deja de servir). */
export async function renovarInvitacion(id: string): Promise<EstadoEnlace> {
  if (!esIdValido(id)) return { error: "Invitación inválida." };
  const supabase = await clienteConSesion();
  const token = nuevoToken();
  const { data, error } = await supabase
    .from("invitacion")
    .update({ token_hash: huellaToken(token), vence_en: venceEn() })
    .eq("id", id)
    .eq("estado", "pendiente")
    .select("id");
  if (error || !data?.length) return { error: "No se pudo renovar el enlace." };
  refresh();
  return { enlace: `${await origen()}/registro/${token}` };
}

/** Anula una invitación pendiente o descarta un registro sin crear la ficha. */
export async function anularInvitacion(id: string) {
  if (!esIdValido(id)) throw new Error("Invitación inválida.");
  const supabase = await clienteConSesion();
  const { error } = await supabase
    .from("invitacion")
    .update({ estado: "anulada" })
    .eq("id", id)
    .in("estado", ["pendiente", "respondida"]);
  if (error) throw new Error("No se pudo anular.");
  refresh();
}

/** Crea la ficha con los datos revisados del registro y marca la invitación como aceptada. */
export async function aceptarInvitacion(
  id: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  if (!esIdValido(id)) return { error: "Invitación inválida." };
  const valores = valoresDe(formData);
  const supabase = await clienteConSesion();

  const { data: invitacion } = await supabase.from("invitacion").select("estado").eq("id", id).maybeSingle();
  if (invitacion?.estado !== "respondida") {
    return { error: "Este registro ya se aceptó o se descartó.", valores };
  }

  const r = await insertarAtletaNuevo(supabase, valores);
  if ("estado" in r) return r.estado;

  // Si esto falla, la ficha ya existe: el registro queda en la lista para descartarlo a mano.
  await supabase.from("invitacion").update({ estado: "aceptada", atleta_id: r.id }).eq("id", id);
  redirect(r.fallaronMedidas ? `/atletas/${r.id}?aviso=medidas` : `/atletas/${r.id}`);
}
