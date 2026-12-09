import { z } from 'zod'

function parsePositiveNumber(label: string) {
  return z
    .string()
    .min(1, `Ingresa ${label}`)
    .transform((raw, ctx) => {
      const value = Number(raw)
      if (!Number.isFinite(value)) {
        ctx.addIssue({
          code: 'custom',
          message: `Ingresa ${label} válido`,
        })
        return z.NEVER
      }
      return value
    })
}

export const catalogFormSchema = z.object({
  name: z.string().min(1, 'El nombre es obligatorio'),
  description: z.string(),
  price: parsePositiveNumber('un precio').pipe(
    z.number().positive('El precio debe ser mayor a 0'),
  ),
  currency: z.string().min(1, 'La moneda es obligatoria'),
  durationMinutes: parsePositiveNumber('una duración').pipe(
    z
      .number()
      .int('Debe ser un número entero')
      .positive('La duración debe ser mayor a 0'),
  ),
  isAvailable: z.boolean(),
  sortOrder: z
    .string()
    .min(1, 'Ingresa un orden')
    .transform((raw, ctx) => {
      const value = Number(raw)
      if (!Number.isFinite(value) || !Number.isInteger(value)) {
        ctx.addIssue({
          code: 'custom',
          message: 'El orden debe ser un entero',
        })
        return z.NEVER
      }
      return value
    }),
})

/** Valores del formulario antes del transform de Zod (inputs = string). */
export type CatalogFormInput = z.input<typeof catalogFormSchema>
/** Valores tras validación (números parseados). */
export type CatalogFormValues = z.output<typeof catalogFormSchema>

export const catalogFormDefaults: CatalogFormInput = {
  name: '',
  description: '',
  price: '',
  currency: 'MXN',
  durationMinutes: '30',
  isAvailable: true,
  sortOrder: '0',
}
