# TresAssist

Panel web para dueños de negocio que operan un bot de WhatsApp: conversaciones con handoff humano, catálogo de servicios, agenda y configuración del negocio.

El panel **no** envía mensajes a WhatsApp; solo lista chats, gestiona handoff/bot y edita settings. La comunicación en tiempo real se hace con polling (`refetchInterval`) o actualización manual — no hay WebSockets/SSE.

## Stack

- **Vite 8** + **React 19** + **TypeScript**
- **Tailwind CSS v4** + **shadcn/ui** (Base UI)
- **React Router 8** + **TanStack Query**
- **React Hook Form** + **Zod**
- **PWA** (`vite-plugin-pwa`)
- Lint: **oxlint**
- Tipografías: Red Hat Display, Commissioner, Reddit Mono

Gestor de paquetes: **pnpm**.

## Requisitos

1. Backend de TresAssist en marcha (API REST bajo `/api`).
2. `VITE_API_URL` apuntando a esa API (ver `.env.example`).
3. En el backend, alinear `PANEL_ORIGIN` con el origin del panel (p. ej. `http://localhost:5173`).

## Desarrollo

```bash
cp .env.example .env.local
# Edita VITE_API_URL si el backend no corre en el puerto del example

pnpm install
pnpm dev
```

Scripts:

| Comando           | Descripción                          |
| ----------------- | ------------------------------------ |
| `pnpm dev`        | Servidor de desarrollo (Vite)        |
| `pnpm run build`  | Typecheck (`tsc -b`) + build de prod |
| `pnpm preview`    | Preview del build                    |
| `pnpm lint`       | oxlint                               |

## Rutas

### Públicas

| Ruta               | Descripción                                      |
| ------------------ | ------------------------------------------------ |
| `/`                | Home                                             |
| `/login`           | Acceso (guest only)                              |
| `/forgot-password` | Solicitar reset                                  |
| `/reset-password`  | Nueva contraseña                                 |
| `/verify-email`    | Verificación de correo                           |
| `/alta`            | Alta del dueño con invitación (sin enlace en UI) |
| `/operador`        | Consola de operador (sin enlace en UI)           |

`/register` redirige a `/login`.

### Panel (JWT requerido, prefijo `/panel`)

| Ruta                                 | Descripción                          |
| ------------------------------------ | ------------------------------------ |
| `/panel`                             | Redirige a conversaciones            |
| `/panel/conversations`               | Lista de chats                       |
| `/panel/conversations/:id`           | Detalle + handoff take/return        |
| `/panel/catalog`                     | Catálogo de servicios                |
| `/panel/agenda`                      | Citas del día + personal             |
| `/panel/business`                    | Datos del negocio, horarios y bot    |

Las URLs antiguas (`/conversations`, `/catalog`, `/business`) redirigen al prefijo `/panel`.

## Estructura

```
src/
  api/           # Cliente HTTP tipado por dominio (auth, conversations, …)
  components/    # Shell, UI compartida, banners
  features/      # Páginas y lógica de UI por dominio
  lib/           # env, query-client, utils
  routes/        # Router, paths, middleware de auth
```

- Imports con alias `@/` (`@/api/…`, `@/features/…`).
- UI y mensajes al usuario en **español**.
- Tipos de contrato en `src/api/types.ts`; llamadas vía `api<T>()` (sin `any`).
- Features cableadas a la API real (sin mocks en el flujo de producción).

## Integración con la API

- `businessId` sale solo del JWT: **nunca** en body ni query.
- JWT de corta duración (~15 min); ante `401` `UNAUTHORIZED` se limpia sesión y se va a login (manejado en `src/api/client.ts`).
- Catálogo: `price` es **number** al escribir y **string** (`"250.00"`) en response.
- Horarios: `weekday` 0 = domingo … 6 = sábado; horas `"HH:mm"`. Enviar `hours` reemplaza todo el set.
- Bot global: `PATCH /api/business/bot`. Handoff por chat: take / return.

Contrato de referencia (borrador en este repo): `docs/draft/api-panel.md` y `docs/draft/auth.md`. La fuente canónica vive en el backend (`backend/docs/frontend/`).

## Documentación interna

| Carpeta           | Contenido                                      |
| ----------------- | ---------------------------------------------- |
| `docs/draft/`     | Borradores de API, auth, agenda, alta operador |
| `docs/scratch/`   | Notas de stack / UX                            |
| `.cursor/rules/`  | Convenciones del panel para el agente          |
# wp_bot_panel
