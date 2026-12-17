import { z } from 'zod'

const categoryNameSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(
    z
      .string()
      .min(1, 'El nombre debe tener al menos 1 carácter')
      .max(40, 'El nombre no puede exceder 40 caracteres'),
  )

export const categoryUpdateSchema = z.object({
  id: z.string().min(1, 'ID de categoría inválido'),
  name: categoryNameSchema,
  percentageBp: z
    .number()
    .int('El porcentaje debe ser un entero en puntos base')
    .min(0, 'El porcentaje no puede ser negativo')
    .max(10_000, 'El porcentaje no puede exceder 100%'),
})

export const updateCategoriesSchema = z
  .object({
    categories: z
      .array(categoryUpdateSchema)
      .length(3, 'Deben enviarse exactamente 3 categorías'),
  })
  .superRefine((value, context) => {
    const ids = new Set(value.categories.map((category) => category.id))
    if (ids.size !== value.categories.length) {
      context.addIssue({
        code: 'custom',
        path: ['categories'],
        message: 'Las categorías no pueden repetirse',
      })
    }
  })

export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>
export type UpdateCategoriesInput = z.infer<typeof updateCategoriesSchema>
