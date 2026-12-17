"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { eliminarAnalisisCuadrantes } from "@/app/(app)/atletas/[id]/cuadrantes/acciones";

/** Borra un análisis; si creó un test de FTP, deja elegir si también se borra. */
export function BorrarAnalisis({ atletaId, id, conTestFtp }: { atletaId: string; id: string; conTestFtp: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const [borrarTest, setBorrarTest] = useState(true);
  const [pendiente, iniciar] = useTransition();
  const router = useRouter();

  const borrar = () =>
    iniciar(async () => {
      try {
        await eliminarAnalisisCuadrantes(atletaId, id, conTestFtp && borrarTest);
        router.push(`/atletas/${atletaId}/cuadrantes`);
      } catch {
        window.alert("No se pudo borrar. Revisa tu conexión e inténtalo de nuevo.");
      }
    });

  if (!abierto) {
    return (
      <Button type="button" variant="outline" size="sm" className="gap-1.5 text-destructive" onClick={() => setAbierto(true)}>
        <Trash2 aria-hidden />
        Borrar análisis
      </Button>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-destructive/40 p-3">
      <p className="text-sm">¿Borrar este análisis y la imagen del gráfico? No se puede deshacer.</p>
      {conTestFtp && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-primary" checked={borrarTest} onChange={(e) => setBorrarTest(e.target.checked)} />
          Borrar también el test de FTP que creó (y ese valor del historial de FTP)
        </label>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="destructive" size="sm" disabled={pendiente} onClick={borrar}>
          {pendiente ? "Borrando…" : "Sí, borrar"}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={pendiente} onClick={() => setAbierto(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
