@AGENTS.md

# Gestión de atletas: guía del proyecto

Herramienta web de uso propio de un entrenador para gestionar atletas, carreras, control semanal y pagos.

- Requisitos: `../Requisitos Fase 1 - Plataforma de gestión de atletas.docx`
- Plan por pasos: `../PLAN_CONSTRUCCION.md`. Trabajar un paso a la vez y cumplir su "Listo cuando" antes de seguir.

## Stack

- Next.js 16 (App Router, Turbopack) con **Cache Components activo**: todo acceso a datos por solicitud (`connection()`, cookies, base de datos) va dentro de `<Suspense>`, o la compilación falla.
- Tailwind CSS 4 y shadcn/ui (estilo `base-nova`, sobre `@base-ui/react`). La utilidad `cn` viene del paquete `cn` (de shadcn), reexportada en `src/lib/utils.ts`.
- Vitest para pruebas unitarias (`src/**/*.test.ts`).
- Supabase (Postgres, Auth con correo y contraseña, y RLS) a partir del paso 2. Despliegue en Netlify (plan gratuito).

## Acceso (paso 3)

- `src/proxy.ts` (antes "middleware") protege todo: sin sesión → `/ingresar`; más de 30 min sin actividad (cookie `ultima_actividad`) → cierra sesión.
- Grupos de rutas: `src/app/(app)` con menú y control de inactividad; `src/app/(acceso)` sin menú.
- Supabase: `crearClienteServidor()` en servidor (dentro de `<Suspense>`), `crearClienteNavegador()` en componentes cliente. En el servidor usar `getClaims()`, nunca `getSession()`.
- La segunda barrera son las reglas RLS: solo el usuario en `privado.entrenador` ve datos. Sin verificación en dos pasos (decisión del entrenador, 15 dic 2026).

## Reglas

- Interfaz y textos en español. Moneda COP en enteros (`src/lib/moneda.ts`).
- Fechas de calendario como texto `AAAA-MM-DD` en hora de Colombia (`src/lib/fechas.ts`). Nunca usar `new Date()` directamente para decidir "hoy".
- La lógica de cobros y semanas va en funciones puras con pruebas, separada de las pantallas.
- Diseñar primero para el celular: barra inferior en móvil y barra lateral desde `md`.
- Nunca subir secretos: `.env.local` está ignorado y `.env.example` va sin valores.

## Comandos (PowerShell)

- `npm.cmd run dev`: servidor local en http://localhost:3000
- `npm.cmd test`: pruebas
- `npm.cmd run lint`: revisión de estilo
- `npm.cmd run build`: compilación de producción
