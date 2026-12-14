"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CampoCodigo } from "@/components/acceso/campo-codigo";
import { MensajeAcceso, traducirErrorAuth } from "@/components/acceso/mensaje-error";
import { cerrarSesion } from "@/components/boton-salir";
import { crearClienteNavegador } from "@/lib/supabase/navegador";

type Registro = { factorId: string; qr: string; secreto: string };

/**
 * Primera vez: registra la app de autenticación (Google Authenticator, Microsoft Authenticator, 1Password…).
 * Muestra el código QR, y al confirmar el primer código la sesión pasa a verificación en dos pasos completa.
 */
export function ConfigurarApp() {
  const [registro, setRegistro] = useState<Registro | null>(null);
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const iniciado = useRef(false);

  useEffect(() => {
    // En desarrollo React ejecuta los efectos dos veces: evitar registrar dos factores.
    if (iniciado.current) return;
    iniciado.current = true;

    (async () => {
      const supabase = crearClienteNavegador();
      // Borrar intentos anteriores que quedaron sin confirmar.
      const { data: factores } = await supabase.auth.mfa.listFactors();
      for (const f of factores?.all ?? []) {
        if (f.factor_type === "totp" && f.status === "unverified") {
          await supabase.auth.mfa.unenroll({ factorId: f.id });
        }
      }
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `App de autenticación ${new Date().toISOString().slice(0, 10)}`,
      });
      if (error || !data) {
        setError(traducirErrorAuth(error));
        return;
      }
      setRegistro({ factorId: data.id, qr: data.totp.qr_code, secreto: data.totp.secret });
    })();
  }, []);

  async function confirmar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!registro) return;
    setEnviando(true);
    setError("");
    const { error } = await crearClienteNavegador().auth.mfa.challengeAndVerify({
      factorId: registro.factorId,
      code: codigo,
    });
    if (error) {
      setError(traducirErrorAuth(error));
      setCodigo("");
      setEnviando(false);
      return;
    }
    // Navegación completa a propósito: proxy.ts debe reevaluar la sesión con las cookies nuevas.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Activa la verificación en dos pasos</CardTitle>
        <CardDescription>Se hace una sola vez. Después, cada ingreso te pedirá el código de la app.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Abre en tu celular una app de autenticación, como Google Authenticator o Microsoft Authenticator.</li>
          <li>Toca «Agregar» o «+» y escanea este código QR.</li>
          <li>Escribe abajo el código de 6 dígitos que aparece en la app.</li>
        </ol>

        {registro ? (
          <div className="flex flex-col items-center gap-3">
            {/* El QR llega como imagen SVG generada por Supabase. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={registro.qr} alt="Código QR para la app de autenticación" className="size-48 rounded-lg bg-white p-2" />
            <details className="w-full text-sm">
              <summary className="cursor-pointer text-muted-foreground">¿No puedes escanear? Escribe la clave a mano</summary>
              <code className="mt-2 block rounded-lg bg-muted p-2 text-center font-mono text-xs break-all select-all">
                {registro.secreto}
              </code>
            </details>
          </div>
        ) : (
          !error && <p className="text-center text-sm text-muted-foreground">Generando código QR…</p>
        )}

        <form onSubmit={confirmar} className="flex flex-col gap-4">
          <CampoCodigo valor={codigo} alCambiar={setCodigo} deshabilitado={!registro || enviando} />
          <MensajeAcceso>{error}</MensajeAcceso>
          <Button type="submit" size="lg" className="h-10" disabled={!registro || codigo.length !== 6 || enviando}>
            {enviando ? "Confirmando…" : "Confirmar y entrar"}
          </Button>
          <Button type="button" variant="ghost" onClick={() => void cerrarSesion()}>
            Cancelar y salir
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
