import type { Metadata } from "next";
import { SeccionPendiente } from "@/components/seccion-pendiente";

export const metadata: Metadata = { title: "Pagos" };

export default function Pagos() {
  return (
    <SeccionPendiente
      titulo="Pagos"
      paso={8}
      descripcion="Ciclos de cobro, registro de pagos (parciales y adelantados), pausas y resúmenes del mes."
    />
  );
}
