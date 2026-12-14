"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MensajeAcceso, traducirErrorAuth } from "@/components/acceso/mensaje-error";
import { crearClienteNavegador } from "@/lib/supabase/navegador";
import { MINUTOS_INACTIVIDAD, registrarActividadEnNavegador } from "@/lib/sesion";

export function FormularioIngreso() {
  const motivo = useSearchParams().get("motivo");
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function ingresar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    const { error } = await crearClienteNavegador().auth.signInWithPassword({
      email: correo.trim(),
      password: contrasena,
    });
    if (error) {
      setError(traducirErrorAuth(error));
      setEnviando(false);
      return;
    }
    registrarActividadEnNavegador();
    // Navegación completa a propósito: proxy.ts reevalúa la sesión con las cookies nuevas
    // y decide si toca verificar el código o configurar la app de autenticación.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Ingresar</CardTitle>
        <CardDescription>Con tu correo y contraseña. Después te pediremos el código de tu app de autenticación.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={ingresar} className="flex flex-col gap-4">
          {motivo === "inactividad" && (
            <MensajeAcceso tipo="aviso">
              Cerramos tu sesión después de {MINUTOS_INACTIVIDAD} minutos sin actividad.
            </MensajeAcceso>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="correo">Correo</Label>
            <Input
              id="correo"
              type="email"
              autoComplete="username"
              required
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              className="h-10"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="contrasena">Contraseña</Label>
            <Input
              id="contrasena"
              type="password"
              autoComplete="current-password"
              required
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              className="h-10"
            />
          </div>
          <MensajeAcceso>{error}</MensajeAcceso>
          <Button type="submit" size="lg" className="h-10" disabled={enviando}>
            {enviando ? "Ingresando…" : "Ingresar"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
