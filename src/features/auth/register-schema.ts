import { z } from 'zod'

export function detectBrowserTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    return tz && tz.length > 0 ? tz : 'America/Mexico_City'
  } catch {
    return 'America/Mexico_City'
  }
}

export const strongPasswordSchema = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .regex(/[a-z]/, 'Incluye al menos una letra minúscula')
  .regex(/[A-Z]/, 'Incluye al menos una letra mayúscula')
  .regex(/[0-9]/, 'Incluye al menos un número')

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, 'El nombre del dueño es obligatorio'),
    businessName: z
      .string()
      .trim()
      .min(1, 'El nombre del negocio es obligatorio'),
    email: z.email('Ingresa un email válido'),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Confirma la contraseña'),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmPassword'],
  })

export type RegisterFormValues = z.infer<typeof registerSchema>

export const registerDefaultValues: RegisterFormValues = {
  name: '',
  businessName: '',
  email: '',
  password: '',
  confirmPassword: '',
}
