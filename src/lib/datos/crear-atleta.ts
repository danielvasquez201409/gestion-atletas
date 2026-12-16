import "server-only";
import type { clienteConSesion } from "@/lib/datos/sesion";
import { crearFilasQueFaltan } from "@/lib/datos/semanas";
import { hoyEnColombia } from "@/lib/fechas";
import { validarAtleta, validarMedidasIniciales } from "@/lib/validacion/atleta";
import type { EstadoFormulario } from "@/lib/validacion/formulario";

type Cliente = Awaited<ReturnType<typeof clienteConSesion>>;

export const ERROR_GUARDAR = "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.";

/**
 * Crea un atleta con sus medidas iniciales a partir de los valores del formulario
 * "Nuevo atleta". Lo usan "Nuevo atleta" y "Aceptar registro".
 * No es una acción de servidor: quien la llame debe haber verificado la sesión.
 */
export async function insertarAtletaNuevo(
  supabase: Cliente,
  valores: Record<string, string>,
): Promise<{ estado: EstadoFormulario } | { id: string; fallaronMedidas: boolean }> {
  const atleta = validarAtleta(valores);
  const medidas = validarMedidasIniciales(valores);
  if (!atleta.ok || !medidas.ok) {
    return {
      estado: {
        errores: { ...(atleta.ok ? {} : atleta.errores), ...(medidas.ok ? {} : medidas.errores) },
        valores,
      },
    };
  }

  const { data, error } = await supabase
    .from("atleta")
    .insert({ ...atleta.datos, fecha_base_cobro: atleta.datos.fecha_inicio })
    .select("id")
    .single();
  if (error || !data) return { estado: { error: ERROR_GUARDAR, valores } };

  // Fila en el control semanal de esta semana. Si falla, se crea la próxima vez que se abra la app.
  try {
    await crearFilasQueFaltan(supabase, hoyEnColombia());
  } catch {
    // No bloquea el guardado del atleta.
  }

  let fallaronMedidas = false;
  if (medidas.datos.length) {
    const hoy = hoyEnColombia();
    const { error: errorMedidas } = await supabase
      .from("medida_atleta")
      .insert(medidas.datos.map((m) => ({ ...m, atleta_id: data.id, fecha: hoy })));
    fallaronMedidas = Boolean(errorMedidas);
  }
  return { id: data.id, fallaronMedidas };
}
