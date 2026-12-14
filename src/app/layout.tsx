import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NavegacionInferior, NavegacionLateral } from "@/components/navegacion";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Gestión de atletas",
    template: "%s · Gestión de atletas",
  },
  description: "Herramienta de gestión de atletas del entrenador.",
  // Herramienta privada: que no la indexen los buscadores.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-background font-sans text-foreground">
        <div className="mx-auto flex min-h-screen max-w-6xl">
          <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col gap-6 border-r px-4 py-6 md:flex">
            <p className="px-3 text-sm font-semibold">Gestión de atletas</p>
            <NavegacionLateral />
          </aside>
          <main className="flex-1 px-4 pt-6 pb-24 md:px-8 md:pb-8">{children}</main>
        </div>
        <NavegacionInferior />
      </body>
    </html>
  );
}
