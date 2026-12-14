/** Mensaje de error o aviso en los formularios de acceso. */
export function MensajeAcceso({ tipo = "error", children }: { tipo?: "error" | "aviso"; children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p
      role={tipo === "error" ? "alert" : "status"}
      className={
        tipo === "error"
          ? "rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          : "rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground"
      }
    >
      {children}
    </p>
  );
}

/** Traduce los errores de Supabase Auth más comunes. */
export function traducirErrorAuth(error: { message?: string; code?: string } | null | undefined): string {
  if (!error) return "";
  const codigo = error.code ?? "";
  const texto = (error.message ?? "").toLowerCase();
  if (codigo === "invalid_credentials" || texto.includes("invalid login")) return "Correo o contraseña incorrectos.";
  if (codigo === "mfa_verification_failed" || texto.includes("invalid totp") || texto.includes("invalid code"))
    return "Código incorrecto o vencido. Escribe el código que muestra ahora la app.";
  if (codigo === "over_request_rate_limit" || codigo === "over_email_send_rate_limit" || texto.includes("rate limit"))
    return "Demasiados intentos. Espera unos minutos y vuelve a intentarlo.";
  if (codigo === "email_not_confirmed") return "El correo de la cuenta no está confirmado.";
  if (texto.includes("fetch")) return "No hay conexión con el servidor. Revisa tu internet.";
  return "Ocurrió un error. Inténtalo de nuevo.";
}
