/** Diseño de las pantallas de acceso: centradas y sin menú. */
export default function LayoutAcceso({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <p className="mb-6 text-center text-sm font-semibold text-muted-foreground">Gestión de atletas</p>
        {children}
      </div>
    </main>
  );
}
