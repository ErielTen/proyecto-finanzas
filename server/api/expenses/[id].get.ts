import { defineEventHandler } from 'h3'
import { getExpense } from '../../services/expenses'
import { requireUser } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'
import { parseUuidParam } from '../../utils/http'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const id = parseUuidParam(event, 'id', 'ID de gasto inválido')
    return getExpense(user.id, id)
  }),
)
