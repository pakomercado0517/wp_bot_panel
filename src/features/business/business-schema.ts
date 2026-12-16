import { z } from 'zod'

const TIME_OF_DAY_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/

const optionalUrlSchema = z
  .string()
  .trim()
  .refine(
    (value) => value.length === 0 || z.url().safeParse(value).success,
    'Ingresa una URL válida',
  )

export const businessHourFormSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    enabled: z.boolean(),
    opensAt: z.string(),
    closesAt: z.string(),
    breakEnabled: z.boolean(),
    breakStartsAt: z.string(),
    breakEndsAt: z.string(),
  })
  .superRefine((day, ctx) => {
    if (!day.enabled) {
      return
    }
    const opensValid = TIME_OF_DAY_REGEX.test(day.opensAt)
    const closesValid = TIME_OF_DAY_REGEX.test(day.closesAt)
    if (!opensValid) {
      ctx.addIssue({
        code: 'custom',
        path: ['opensAt'],
        message: 'Usa formato HH:mm',
      })
    }
    if (!closesValid) {
      ctx.addIssue({
        code: 'custom',
        path: ['closesAt'],
        message: 'Usa formato HH:mm',
      })
    }
    if (opensValid && closesValid && day.opensAt >= day.closesAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['closesAt'],
        message: 'Debe ser posterior a la hora de apertura',
      })
    }
    if (!day.breakEnabled) {
      return
    }
    const breakStartValid = TIME_OF_DAY_REGEX.test(day.breakStartsAt)
    const breakEndValid = TIME_OF_DAY_REGEX.test(day.breakEndsAt)
    if (!breakStartValid) {
      ctx.addIssue({
        code: 'custom',
        path: ['breakStartsAt'],
        message: 'Usa formato HH:mm',
      })
    }
    if (!breakEndValid) {
      ctx.addIssue({
        code: 'custom',
        path: ['breakEndsAt'],
        message: 'Usa formato HH:mm',
      })
    }
    if (opensValid && breakStartValid && day.breakStartsAt <= day.opensAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['breakStartsAt'],
        message: 'Debe ser posterior a la hora de apertura',
      })
    }
    if (
      breakStartValid &&
      breakEndValid &&
      day.breakEndsAt <= day.breakStartsAt
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['breakEndsAt'],
        message: 'Debe ser posterior al inicio de la comida',
      })
    }
    if (closesValid && breakEndValid && day.breakEndsAt >= day.closesAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['breakEndsAt'],
        message: 'Debe ser anterior a la hora de cierre',
      })
    }
  })

export const businessFormSchema = z.object({
  timezone: z.string().trim().min(1, 'La zona horaria es obligatoria'),
  welcomeMessage: z
    .string()
    .trim()
    .min(1, 'El saludo no puede estar vacío')
    .max(240, 'El saludo puede tener hasta 240 caracteres'),
  bookingConfirmationNote: z
    .string()
    .trim()
    .max(160, 'La nota puede tener hasta 160 caracteres'),
  address: z.string(),
  mapsUrl: optionalUrlSchema,
  paymentMethods: z.string(),
  cleanupMinutes: z
    .number({ error: 'Ingresa un número entero entre 0 y 120' })
    .int('Ingresa un número entero entre 0 y 120')
    .min(0, 'El margen debe estar entre 0 y 120 minutos')
    .max(120, 'El margen debe estar entre 0 y 120 minutos'),
  hours: z.array(businessHourFormSchema),
})

export type BusinessHourFormValue = z.infer<typeof businessHourFormSchema>
export type BusinessFormValues = z.infer<typeof businessFormSchema>

export const WEEKDAY_LABELS: { weekday: number; label: string }[] = [
  { weekday: 0, label: 'Domingo' },
  { weekday: 1, label: 'Lunes' },
  { weekday: 2, label: 'Martes' },
  { weekday: 3, label: 'Miércoles' },
  { weekday: 4, label: 'Jueves' },
  { weekday: 5, label: 'Viernes' },
  { weekday: 6, label: 'Sábado' },
]

export function defaultHoursForm(): BusinessHourFormValue[] {
  return WEEKDAY_LABELS.map(({ weekday }) => ({
    weekday,
    enabled: false,
    opensAt: '10:00',
    closesAt: '19:00',
    breakEnabled: false,
    breakStartsAt: '14:00',
    breakEndsAt: '16:00',
  }))
}
