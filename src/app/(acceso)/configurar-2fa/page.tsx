import type { Metadata } from "next";
import { ConfigurarApp } from "./configurar-app";

export const metadata: Metadata = { title: "Configurar verificación en dos pasos" };

export default function Configurar2fa() {
  return <ConfigurarApp />;
}
