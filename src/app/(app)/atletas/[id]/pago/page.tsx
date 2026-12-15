import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FormularioPago } from "@/components/pagos/formulario-pago";
import { obtenerFicha } from "@/lib/datos/atletas";
import { cobrosDeAtleta } from "@/lib/datos/cobros";
import { siguientesFechasDeCobro, tarifaVigente } from "@/lib/cobros";
import { hoyEnColombia } from "@/lib/fechas";
import { registrarPago } from "@/app/(app)/pagos/acciones";

export const metadata: Metadata = { title: "Registrar pago" };

export default function RegistrarPago({ params }: PageProps<"/atletas/[id]/pago">) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/atletas/[id]/pago">["params"] }) {
  const { id } = await params;
  const [ficha, cobros] = await Promise.all([obtenerFicha(id), cobrosDeAtleta(id)]);
  if (!ficha || !cobros) notFound();
  const hoy = hoyEnColombia();

  // Ciclos abiertos, del más antiguo al más nuevo.
  const abiertos = cobros.ciclos
    .filter((c) => c.saldo > 0)
    .sort((a, b) => a.fecha_vencimiento.localeCompare(b.fecha_vencimiento))
    .map((c) => ({ id: c.id, fecha_vencimiento: c.fecha_vencimiento, valor: c.valor, saldo: c.saldo, en_pausa: c.en_pausa }));

  // Ciclos futuros posibles: las fechas de cobro siguientes al último ciclo (o a hoy), con tarifa vigente.
  const ultima = cobros.ciclos.map((c) => c.fecha_vencimiento).sort().at(-1);
  const desde = ultima && ultima > hoy ? ultima : hoy;
  const tarifas = cobros.tarifas.map((t) => ({ valor_mensual: Number(t.valor_mensual), vigente_desde: t.vigente_desde }));
  const futurosPosibles = siguientesFechasDeCobro(ficha.atleta.fecha_base_cobro, desde, 12)
    .map((fecha) => ({ fecha_vencimiento: fecha, valor: tarifaVigente(tarifas, fecha) }))
    .filter((c): c is { fecha_vencimiento: string; valor: number } => c.valor !== null);

  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Registrar pago: {ficha.atleta.nombre}</h1>
      <FormularioPago
        accion={registrarPago.bind(null, id)}
        abiertos={abiertos}
        futurosPosibles={futurosPosibles}
        hoy={hoy}
        urlCancelar={`/atletas/${id}#pagos`}
      />
    </>
  );
}
