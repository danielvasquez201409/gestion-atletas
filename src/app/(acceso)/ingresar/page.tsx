import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioIngreso } from "./formulario-ingreso";

export const metadata: Metadata = { title: "Ingresar" };

export default function Ingresar() {
  return (
    <Suspense>
      <FormularioIngreso />
    </Suspense>
  );
}
