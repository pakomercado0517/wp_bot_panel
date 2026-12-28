import { z } from 'zod'

const WALL_DATE = /^\d{4}-\d{2}-\d{2}$/
const AMOUNT = /^\d+(\.\d{1,2})?$/
const MAX_AMOUNT = 99_999_999.99

export function createPaymentFormSchema(today: string) {
  return z
    .object({
      amount: z
        .string()
        .trim()
        .regex(AMOUNT, 'Escribe un monto con máximo 2 decimales')
        .refine((value) => Number(value) > 0, 'El monto debe ser mayor a 0')
        .refine(
          (value) => Number(value) <= MAX_AMOUNT,
          'El monto es demasiado grande',
        ),
      method: z.enum(['SPEI', 'CASH', 'DEBIT_CARD', 'CREDIT_CARD']),
      reference: z.string().trim().max(60, 'Máximo 60 caracteres'),
      paidOn: z
        .string()
        .regex(WALL_DATE, 'Elige una fecha')
        .refine((value) => value <= today, 'La fecha no puede ser futura'),
      months: z
        .string()
        .refine(
          (value) =>
            Number.isInteger(Number(value)) &&
            Number(value) >= 1 &&
            Number(value) <= 12,
          'Elige de 1 a 12 meses',
        ),
    })
    .superRefine((values, ctx) => {
      if (values.method === 'SPEI' && values.reference.length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['reference'],
          message: 'La referencia es obligatoria en transferencias SPEI',
        })
      }
    })
}

export type PaymentFormValues = z.infer<
  ReturnType<typeof createPaymentFormSchema>
>
