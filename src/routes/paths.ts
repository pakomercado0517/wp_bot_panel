/**
 * Rutas de la app. Las del panel viven bajo `/panel` para que el
 * middleware de auth las proteja de forma extensible.
 */
export const paths = {
  home: '/',
  login: '/login',
  /** Alta del dueño con invitación. No se enlaza desde el panel ni desde la home. */
  alta: '/alta',
  /** Consola de operador. No se enlaza desde el panel ni desde la home. */
  operator: '/operador',
  operatorBusiness: (businessId: string) =>
    `/operador/negocios/${encodeURIComponent(businessId)}`,
  register: '/register',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  verifyEmail: '/verify-email',
  confirmEmail: '/confirm-email',
  panel: {
    root: '/panel',
    conversations: '/panel/conversations',
    conversationDetail: (id: string) =>
      `/panel/conversations/${encodeURIComponent(id)}`,
    business: '/panel/business',
    catalog: '/panel/catalog',
    agenda: '/panel/agenda',
  },
} as const

/** Destino por defecto tras login/register. */
export const PANEL_HOME = paths.panel.conversations

/**
 * Prefijos protegidos. Añade aquí nuevas áreas del panel
 * (ej. `/panel/appointments`) y quedarán cubiertas por el middleware.
 */
export const PROTECTED_PATH_PREFIXES = [paths.panel.root] as const

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

export function loginPath(from?: string): string {
  if (!from || from === paths.login || from === paths.register) {
    return paths.login
  }
  return `${paths.login}?from=${encodeURIComponent(from)}`
}
