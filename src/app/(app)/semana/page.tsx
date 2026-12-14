import type { Metadata } from "next";
import { SeccionPendiente } from "@/components/seccion-pendiente";

export const metadata: Metadata = { title: "Semana" };

export default function Semana() {
  return (
    <SeccionPendiente
      titulo="Control semanal"
      paso={6}
      descripcion="Una fila por atleta activo con las casillas Analizada y Planeada, una nota por semana y el filtro de pendientes."
    />
  );
}
