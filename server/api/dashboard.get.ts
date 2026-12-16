import { defineEventHandler, getQuery } from 'h3'
import { getDashboard } from '../services/dashboard'
import { requireUser } from '../utils/auth'
import { apiHandler, badRequest } from '../utils/errors'
import { isValidMonth, toMonthInPanama } from '../../shared/domain/dates'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const rawMonth = getQuery(event).month
    const month = rawMonth === undefined ? toMonthInPanama() : String(rawMonth)
    if (!isValidMonth(month)) throw badRequest('Mes inválido')
    return getDashboard(user.id, month)
  }),
)
