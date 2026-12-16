import { defineEventHandler, getRouterParam } from 'h3'
import { isValidMonth } from '../../../shared/domain/dates'
import { getMonth } from '../../services/months'
import { requireUser } from '../../utils/auth'
import { apiHandler, badRequest } from '../../utils/errors'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const month = getRouterParam(event, 'month')
    if (!month || !isValidMonth(month)) throw badRequest('Mes inválido')
    return getMonth(user.id, month)
  }),
)
