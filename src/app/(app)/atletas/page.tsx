import type { Metadata } from "next";
import { SeccionPendiente } from "@/components/seccion-pendiente";

export const metadata: Metadata = { title: "Atletas" };

export default function Atletas() {
  return (
    <SeccionPendiente
      titulo="Atletas"
      paso={4}
      descripcion="Fichas de atletas: datos personales y deportivos, umbrales con historial, objetivos, lesiones y estado."
    />
  );
}
