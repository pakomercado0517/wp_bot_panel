import { redirect, type MiddlewareFunction } from 'react-router'
import { hasValidSession } from '@/features/auth/session'
import { queryClient } from '@/lib/query-client'
import { loginPath, PANEL_HOME, paths } from '@/routes/paths'

/**
 * Protege rutas del panel: sin sesión válida → `/login?from=…`.
 * Aplica este middleware al layout padre de las rutas protegidas
 * (o a cualquier ruta nueva que quieras blindar).
 */
export const requireAuthMiddleware: MiddlewareFunction = async (
  { request },
  next,
) => {
  if (!hasValidSession()) {
    queryClient.clear()
    const url = new URL(request.url)
    throw redirect(loginPath(url.pathname + url.search))
  }

  await next()
}

/**
 * Evita que un usuario ya autenticado vea login/register.
 */
export const redirectIfAuthenticatedMiddleware: MiddlewareFunction = async (
  _args,
  next,
) => {
  if (hasValidSession()) {
    throw redirect(PANEL_HOME)
  }

  await next()
}

/** Atajos listos para `middleware: [...]` en las rutas. */
export const panelAuthMiddleware = [requireAuthMiddleware]
export const guestOnlyMiddleware = [redirectIfAuthenticatedMiddleware]

export { paths, PANEL_HOME }
