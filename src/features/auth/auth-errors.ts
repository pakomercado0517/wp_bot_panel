import { ApiRequestError } from '@/api/client'
import { getValidationFieldErrors } from '@/api/types'

const RATE_LIMIT_COOLDOWN_MS = 60_000

export function getAuthSubmitError(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return 'No se pudo completar la solicitud. Intenta de nuevo.'
  }

  switch (error.error.code) {
    case 'INVALID_CREDENTIALS':
      return 'Email o contraseña incorrectos.'
    case 'OPERATOR_UNAUTHORIZED':
      return 'La clave no coincide. Escríbela de nuevo.'
    case 'INVALID_INVITE':
      return 'Esta invitación no es válida o ya se usó.'
    case 'EMAIL_TAKEN':
      return 'Ese email ya está registrado.'
    case 'EMAIL_UNCHANGED':
      return 'Ese correo ya es el de tu cuenta.'
    case 'EVOLUTION_INSTANCE_TAKEN':
      return 'Ese nombre de instancia de WhatsApp ya está en uso.'
    case 'RATE_LIMITED':
      return (
        error.error.message ||
        'Demasiados intentos. Intenta de nuevo más tarde.'
      )
    case 'VALIDATION_ERROR':
      return error.error.message || 'Revisa los datos del formulario.'
    default:
      return error.error.message || 'Ocurrió un error. Intenta de nuevo.'
  }
}

export function getAuthFieldErrors(
  error: unknown,
  fieldMap?: Record<string, string>,
): Record<string, string> {
  if (!(error instanceof ApiRequestError)) {
    return {}
  }

  const raw = getValidationFieldErrors(error.error)
  if (!fieldMap) {
    return raw
  }

  const mapped: Record<string, string> = {}
  for (const [apiField, message] of Object.entries(raw)) {
    mapped[fieldMap[apiField] ?? apiField] = message
  }
  return mapped
}

export function isRateLimited(error: unknown): boolean {
  return (
    error instanceof ApiRequestError &&
    (error.status === 429 || error.error.code === 'RATE_LIMITED')
  )
}

export function getRateLimitCooldownMs(): number {
  return RATE_LIMIT_COOLDOWN_MS
}
