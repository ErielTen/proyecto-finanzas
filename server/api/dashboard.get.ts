import { defineEventHandler, getQuery } from 'h3'
import { getDashboard } from '../services/dashboard'
import { requireUser } from '../utils/auth'
import { apiHandler, badRequest } from '../utils/errors'
import { toMonthInPanama } from '../../shared/domain/dates'
import { monthQuerySchema } from '../schemas/months'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const rawMonth = getQuery(event).month
    if (rawMonth === undefined) return getDashboard(user.id, toMonthInPanama())
    if (typeof rawMonth !== 'string') throw badRequest('Mes inválido')
    const parsedMonth = monthQuerySchema.safeParse(rawMonth)
    if (!parsedMonth.success) throw badRequest('Mes inválido')
    const month = parsedMonth.data
    return getDashboard(user.id, month)
  }),
)
