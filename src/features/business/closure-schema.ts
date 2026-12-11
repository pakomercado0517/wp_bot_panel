import { z } from 'zod'

const WALL_DATE = /^\d{4}-\d{2}-\d{2}$/

export function createClosureFormSchema(today: string) {
  return z.object({
    date: z
      .string()
      .trim()
      .regex(WALL_DATE, 'Elige una fecha')
      .refine((value) => value >= today, 'Elige hoy o una fecha futura'),
    label: z.string().trim().max(80, 'Máximo 80 caracteres'),
  })
}

export type ClosureFormValues = z.infer<
  ReturnType<typeof createClosureFormSchema>
>
