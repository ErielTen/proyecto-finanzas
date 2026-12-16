import { z } from 'zod'
import { isValidDate } from '../../shared/domain/dates'
import { MAX_AMOUNT_CENTS } from '../../shared/domain/money'

const incomeDateSchema = z
  .string()
  .refine(isValidDate, 'La fecha debe ser válida con formato YYYY-MM-DD')

const amountCentsSchema = z
  .number()
  .int('El monto debe ser un entero en centavos')
  .min(1, 'El monto debe ser mayor que cero')
  .max(MAX_AMOUNT_CENTS, 'El monto excede el máximo permitido')

const descriptionSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(
    z
      .string()
      .min(1, 'La descripción no puede estar vacía')
      .max(160, 'La descripción no puede exceder 160 caracteres'),
  )

const optionalDescriptionSchema = z.union([descriptionSchema, z.null()]).optional()

export const createIncomeSchema = z.object({
  amountCents: amountCentsSchema,
  occurredOn: incomeDateSchema.optional(),
  description: optionalDescriptionSchema,
})

export const updateIncomeSchema = z.object({
  amountCents: amountCentsSchema.optional(),
  occurredOn: incomeDateSchema.optional(),
  description: optionalDescriptionSchema,
})

export type CreateIncomeInput = z.infer<typeof createIncomeSchema>
export type UpdateIncomeInput = z.infer<typeof updateIncomeSchema>
