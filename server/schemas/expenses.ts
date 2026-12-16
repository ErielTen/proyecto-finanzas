import { z } from 'zod'
import { amountCentsSchema, businessDateSchema, optionalDescriptionSchema } from './fields'

const categoryIdSchema = z.string().min(1, 'ID de categoría inválido')

export const createExpenseSchema = z.object({
  categoryId: categoryIdSchema,
  amountCents: amountCentsSchema,
  occurredOn: businessDateSchema.optional(),
  description: optionalDescriptionSchema,
})

export const updateExpenseSchema = z.object({
  categoryId: categoryIdSchema.optional(),
  amountCents: amountCentsSchema.optional(),
  occurredOn: businessDateSchema.optional(),
  description: optionalDescriptionSchema,
})

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>
