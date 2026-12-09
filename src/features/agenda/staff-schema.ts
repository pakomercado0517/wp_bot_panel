import { z } from 'zod'

export const staffNameSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio'),
})

export type StaffNameFormValues = z.infer<typeof staffNameSchema>

export const staffNameDefaults: StaffNameFormValues = {
  name: '',
}
