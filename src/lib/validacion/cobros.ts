import { z } from "zod";
import { ESTADOS_CICLO } from "@/lib/cobros";
import { partesFecha } from "@/lib/fechas";
import { leerMontoCOP } from "@/lib/moneda";
import { textoONulo } from "./formulario";

const fechaValida = (fecha: string) => {
  try {
    partesFecha(fecha);
    return true;
  } catch {
    return false;
  }
};

const fecha = (mensaje: string) =>
  z.string({ error: mensaje }).trim().min(1, mensaje).refine(fechaValida, "Fecha inválida.");

/** Monto en pesos: acepta "350000", "350.000" o "$ 350.000". */
const monto = ({ minimo, mensaje }: { minimo: number; mensaje: string }) =>
  z.string({ error: mensaje }).transform((v, ctx) => {
    const valor = leerMontoCOP(v ?? "");
    if (valor === null || valor < minimo) {
      ctx.addIssue({ code: "custom", message: mensaje });
      return z.NEVER;
    }
    return valor;
  });

const texto = (maximo: number) =>
  z
    .string()
    .max(maximo, `Máximo ${maximo} caracteres.`)
    .optional()
    .transform((v) => textoONulo(v));

export const esquemaTarifa = z.object({
  valor_mensual: monto({ minimo: 1, mensaje: "Escribe el valor mensual en pesos, por ejemplo 350.000." }),
  vigente_desde: fecha("Indica desde cuándo rige."),
});

export const esquemaCiclo = z.object({
  valor: monto({ minimo: 0, mensaje: "Escribe el valor en pesos (puede ser 0)." }),
  estado: z.enum(ESTADOS_CICLO.map((e) => e.valor) as [string, ...string[]], { error: "Estado inválido." }),
});

export const esquemaPago = z.object({
  fecha: fecha("Indica la fecha del pago."),
  monto: monto({ minimo: 1, mensaje: "Escribe el monto en pesos, por ejemplo 350.000." }),
  medio: texto(50),
  nota: texto(500),
});

export const esquemaPausa = z.object({
  fecha_pausa: fecha("Indica la fecha de la pausa."),
  motivo: texto(200),
});

/** Reanudar una pausa o reactivar un atleta inactivo: nueva fecha de cobro. */
export const esquemaReanudar = z.object({
  fecha_reanudacion: fecha("Indica la fecha en que vuelve."),
  nueva_fecha_cobro: fecha("Indica la nueva fecha de cobro."),
});
