import { z } from 'zod'
import { isValidDate } from '../../shared/domain/dates'
import { MAX_AMOUNT_CENTS } from '../../shared/domain/money'

export const uuidSchema = z.string().uuid()

export const businessDateSchema = z
  .string()
  .refine(isValidDate, 'La fecha debe ser válida con formato YYYY-MM-DD')

export const amountCentsSchema = z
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

export const optionalDescriptionSchema = z.union([descriptionSchema, z.null()]).optional()
