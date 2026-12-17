import { z } from 'zod'
import { amountCentsSchema, businessDateSchema, optionalDescriptionSchema } from './fields'

export const createIncomeSchema = z.object({
  amountCents: amountCentsSchema,
  occurredOn: businessDateSchema.optional(),
  description: optionalDescriptionSchema,
})

export const updateIncomeSchema = z.object({
  amountCents: amountCentsSchema.optional(),
  occurredOn: businessDateSchema.optional(),
  description: optionalDescriptionSchema,
})

export type CreateIncomeInput = z.infer<typeof createIncomeSchema>
export type UpdateIncomeInput = z.infer<typeof updateIncomeSchema>
