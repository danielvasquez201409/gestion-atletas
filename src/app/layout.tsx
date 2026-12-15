import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Logo } from "@/components/logo";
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
        <header className="sticky top-0 z-20 bg-sidebar px-4 py-3 md:hidden">
          <Logo />
        </header>
        <div className="flex min-h-screen">
          <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-8 bg-sidebar px-4 py-6 md:flex">
            <Logo className="px-2" />
            <NavegacionLateral />
          </aside>
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 md:px-8 md:pb-8">{children}</main>
        </div>
        <NavegacionInferior />
      </body>
    </html>
  );
}
