"use server";

import { crearClientePublico } from "@/lib/supabase/publico";
import { tokenConForma } from "@/lib/invitaciones";
import { validarRegistro } from "@/lib/validacion/registro";
import { valoresDe, type EstadoFormulario } from "@/lib/validacion/formulario";

/**
 * El atleta envía su registro. Se puede llamar con un POST directo, por eso valida
 * todo aquí; la base además solo acepta la respuesta si el enlace sigue vigente.
 */
export async function enviarRegistro(
  token: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const valores = valoresDe(formData);
  if (!tokenConForma(token)) return { error: "Este enlace no es válido.", valores };

  const registro = validarRegistro(valores);
  if (!registro.ok) return { errores: registro.errores, valores };

  const supabase = crearClientePublico();
  const { data, error } = await supabase.rpc("responder_invitacion", {
    p_token: token,
    p_respuestas: registro.datos,
  });
  if (error) return { error: "No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.", valores };
  if (!data) {
    return {
      error: "Este enlace ya se usó o venció. Pídele a tu entrenador uno nuevo.",
      valores,
    };
  }
  return { ok: true };
}
