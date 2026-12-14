import type { Metadata } from "next";
import { SeccionPendiente } from "@/components/seccion-pendiente";

export const metadata: Metadata = { title: "Carreras" };

export default function Carreras() {
  return (
    <SeccionPendiente
      titulo="Carreras"
      paso={5}
      descripcion="Carreras planeadas y completadas de cada atleta, con tiempos por segmento y filtros por atleta, tipo y fecha."
    />
  );
}
