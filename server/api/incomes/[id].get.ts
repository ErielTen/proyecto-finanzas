import { defineEventHandler } from 'h3'
import { getIncome } from '../../services/incomes'
import { requireUser } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'
import { parseUuidParam } from '../../utils/http'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const id = parseUuidParam(event, 'id', 'ID de ingreso inválido')
    return getIncome(user.id, id)
  }),
)
