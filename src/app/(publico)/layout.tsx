import type { Metadata } from "next";
import { NombreMarca, SimboloCaiman } from "@/components/logo";

// Los enlaces de registro son personales: que los buscadores no los guarden.
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Páginas públicas (sin sesión ni menú): el registro del atleta. */
export default function LayoutPublico({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen bg-muted/30">
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-3">
          <SimboloCaiman className="h-9" />
          <NombreMarca className="text-lg" />
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6 md:py-10">{children}</main>
    </div>
  );
}
