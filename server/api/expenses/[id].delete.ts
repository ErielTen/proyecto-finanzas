import { defineEventHandler, setResponseStatus } from 'h3'
import { deleteExpense } from '../../services/expenses'
import { requireUser } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'
import { parseUuidParam } from '../../utils/http'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const id = parseUuidParam(event, 'id', 'ID de gasto inválido')
    deleteExpense(user.id, id)
    setResponseStatus(event, 204)
    return null
  }),
)
