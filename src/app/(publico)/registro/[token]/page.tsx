import type { Metadata } from "next";
import { Suspense } from "react";
import { crearClientePublico } from "@/lib/supabase/publico";
import { tokenConForma } from "@/lib/invitaciones";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormularioRegistro } from "./formulario-registro";
import { enviarRegistro } from "./acciones";

export const metadata: Metadata = { title: "Registro" };

export default function Registro({ params }: PageProps<"/registro/[token]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: PageProps<"/registro/[token]">["params"] }) {
  const { token } = await params;
  let vigente: { nombre: string | null } | null = null;
  if (tokenConForma(token)) {
    const { data } = await crearClientePublico().rpc("invitacion_vigente", { p_token: token });
    vigente = data?.[0] ?? null;
  }

  if (!vigente) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Este enlace ya no sirve</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Puede que ya lo hayas usado o que haya vencido (dura 7 días). Pídele a tu entrenador un enlace nuevo.
        </CardContent>
      </Card>
    );
  }

  return <FormularioRegistro accion={enviarRegistro.bind(null, token)} nombre={vigente.nombre ?? ""} />;
}
