import { z } from 'zod'

export const monthLimitSchema = z.number().int().min(1).max(24)

export const monthQuerySchema = z.string().regex(/^\d{4}-\d{2}$/, 'Mes inválido')

export const closeMonthBodySchema = z.object({
  confirm: z.literal(true),
})

export type CloseMonthBody = z.infer<typeof closeMonthBodySchema>
