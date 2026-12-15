import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { FormularioAtleta } from "@/components/atletas/formulario-atleta";
import { hoyEnColombia } from "@/lib/fechas";
import { crearAtleta } from "../acciones";

export const metadata: Metadata = { title: "Nuevo atleta" };

export default function NuevoAtleta() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <h1 className="text-2xl font-semibold tracking-tight">Nuevo atleta</h1>
      <Suspense>
        <Formulario />
      </Suspense>
    </div>
  );
}

async function Formulario() {
  // La fecha de hoy se calcula en cada visita.
  await connection();
  return <FormularioAtleta accion={crearAtleta} hoy={hoyEnColombia()} urlCancelar="/atletas" />;
}
