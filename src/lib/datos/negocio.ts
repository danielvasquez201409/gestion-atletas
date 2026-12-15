import "server-only";
import { clienteConSesion } from "./sesion";
import { hoyEnColombia, partesFecha, ultimoDiaDelMes, type FechaISO } from "@/lib/fechas";
import { inicioDelPeriodo, ultimosMeses, type AtletaNegocio } from "@/lib/negocio";

/**
 * Datos del tablero del negocio para los últimos 12 meses: pagos, ciclos de cobro y atletas.
 * La fecha de baja de un inactivo es aproximada: el día (hora de Colombia) en que se modificó
 * su ficha por última vez, que normalmente es cuando se inactivó.
 */
export async function datosDeNegocio(hoy: FechaISO) {
  const supabase = await clienteConSesion();
  const meses = ultimosMeses(hoy);
  const desde = inicioDelPeriodo(meses);
  const { anio, mes } = partesFecha(hoy);
  const hasta = ultimoDiaDelMes(anio, mes);

  const [pagos, ciclos, atletas] = await Promise.all([
    supabase.from("pago").select("fecha, monto").gte("fecha", desde).lte("fecha", hasta),
    supabase
      .from("ciclo_cobro")
      .select("fecha_vencimiento, valor, en_pausa")
      .gte("fecha_vencimiento", desde)
      .lte("fecha_vencimiento", hasta),
    supabase.from("atleta").select("fecha_inicio, estado, actualizado_en"),
  ]);
  const error = pagos.error ?? ciclos.error ?? atletas.error;
  if (error) throw new Error(`No se pudieron cargar los datos del negocio: ${error.message}`);

  return {
    meses,
    pagos: (pagos.data ?? []).map((p) => ({ fecha: p.fecha, monto: Number(p.monto) })),
    ciclos: (ciclos.data ?? []).map((c) => ({ ...c, valor: Number(c.valor) })),
    atletas: (atletas.data ?? []).map(
      (a): AtletaNegocio => ({
        fecha_inicio: a.fecha_inicio,
        estado: a.estado as AtletaNegocio["estado"],
        fecha_baja: a.estado === "inactivo" ? hoyEnColombia(new Date(a.actualizado_en)) : null,
      }),
    ),
  };
}
