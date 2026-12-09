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
  })

export const businessFormSchema = z.object({
  timezone: z.string().trim().min(1, 'La zona horaria es obligatoria'),
  welcomeMessage: z.string(),
  address: z.string(),
  mapsUrl: optionalUrlSchema,
  paymentMethods: z.string(),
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
  }))
}
