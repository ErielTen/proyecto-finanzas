import { defineEventHandler } from 'h3'
import { updateExpenseSchema } from '../../schemas/expenses'
import { updateExpense } from '../../services/expenses'
import { requireUser } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'
import { parseUuidParam, readJsonBody } from '../../utils/http'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const id = parseUuidParam(event, 'id', 'ID de gasto inválido')
    const input = await readJsonBody(event, updateExpenseSchema)
    return updateExpense(user.id, id, input)
  }),
)
