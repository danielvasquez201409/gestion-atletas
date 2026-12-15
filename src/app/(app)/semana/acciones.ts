"use server";

import { refresh } from "next/cache";
import { clienteConSesion } from "@/lib/datos/sesion";
import { esIdValido } from "@/lib/datos/atletas";
import { hoyEnColombia } from "@/lib/fechas";
import { cambioDeCasilla, type CasillaSemana } from "@/lib/semanas";

const ERROR_GUARDAR = "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.";

/** Marca o desmarca "Analizada" o "Planeada". Al marcar se guarda la fecha de hoy. */
export async function marcarCasilla(filaId: string, casilla: CasillaSemana, marcada: boolean) {
  if (!esIdValido(filaId)) throw new Error("Identificador inválido.");
  if (casilla !== "analizada" && casilla !== "planeada") throw new Error("Casilla inválida.");
  const supabase = await clienteConSesion();
  const { error } = await supabase
    .from("semana_control")
    .update(cambioDeCasilla(casilla, marcada === true, hoyEnColombia()))
    .eq("id", filaId);
  if (error) throw new Error(ERROR_GUARDAR);
  refresh();
}

/** Guarda la nota corta de la semana del atleta. */
export async function guardarNota(filaId: string, nota: string) {
  if (!esIdValido(filaId)) throw new Error("Identificador inválido.");
  const limpia = String(nota ?? "").trim().slice(0, 500);
  const supabase = await clienteConSesion();
  const { error } = await supabase
    .from("semana_control")
    .update({ nota: limpia === "" ? null : limpia })
    .eq("id", filaId);
  if (error) throw new Error(ERROR_GUARDAR);
  refresh();
}
