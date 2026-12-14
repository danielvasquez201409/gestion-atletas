import type { Metadata } from "next";
import { VerificarCodigo } from "./verificar-codigo";

export const metadata: Metadata = { title: "Verificar código" };

export default function Verificar() {
  return <VerificarCodigo />;
}
