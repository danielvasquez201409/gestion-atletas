"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CampoCodigo } from "@/components/acceso/campo-codigo";
import { MensajeAcceso, traducirErrorAuth } from "@/components/acceso/mensaje-error";
import { cerrarSesion } from "@/components/boton-salir";
import { crearClienteNavegador } from "@/lib/supabase/navegador";
import { registrarActividadEnNavegador } from "@/lib/sesion";

/** Segundo paso de cada ingreso: el código de la app de autenticación. */
export function VerificarCodigo() {
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function verificar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    const supabase = crearClienteNavegador();
    const { data: factores, error: errorFactores } = await supabase.auth.mfa.listFactors();
    const factor = factores?.totp[0];
    if (errorFactores || !factor) {
      setError(errorFactores ? traducirErrorAuth(errorFactores) : "No hay una app de autenticación registrada.");
      setEnviando(false);
      return;
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: codigo });
    if (error) {
      setError(traducirErrorAuth(error));
      setCodigo("");
      setEnviando(false);
      return;
    }
    registrarActividadEnNavegador();
    // Navegación completa a propósito: proxy.ts debe reevaluar la sesión con las cookies nuevas.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Verificación en dos pasos</CardTitle>
        <CardDescription>Abre tu app de autenticación y escribe el código que muestra ahora.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={verificar} className="flex flex-col gap-4">
          <CampoCodigo valor={codigo} alCambiar={setCodigo} deshabilitado={enviando} />
          <MensajeAcceso>{error}</MensajeAcceso>
          <Button type="submit" size="lg" className="h-10" disabled={codigo.length !== 6 || enviando}>
            {enviando ? "Verificando…" : "Entrar"}
          </Button>
          <Button type="button" variant="ghost" onClick={() => void cerrarSesion()}>
            Usar otra cuenta
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
