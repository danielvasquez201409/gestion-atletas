# Gestión de atletas

Herramienta web privada para gestionar atletas, carreras, control semanal y pagos.

## Requisitos

- Node.js 24 o superior
- npm

## Primeros pasos

```powershell
npm.cmd install
Copy-Item .env.example .env.local   # luego completar los valores
npm.cmd run dev
```

Abrir http://localhost:3000.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm.cmd run dev` | Servidor de desarrollo |
| `npm.cmd test` | Pruebas unitarias (Vitest) |
| `npm.cmd run lint` | Revisión de estilo (ESLint) |
| `npm.cmd run build` | Compilación de producción |

## Documentos

- Requisitos de la Fase 1: `../Requisitos Fase 1 - Plataforma de gestión de atletas.docx`
- Plan de construcción por pasos: `../PLAN_CONSTRUCCION.md`
