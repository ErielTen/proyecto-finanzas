import { defineEventHandler, setResponseStatus } from 'h3'
import { createExpenseSchema } from '../../schemas/expenses'
import { createExpense } from '../../services/expenses'
import { requireUser } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'
import { readJsonBody } from '../../utils/http'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const input = await readJsonBody(event, createExpenseSchema)
    const expense = createExpense(user.id, input)
    setResponseStatus(event, 201)
    return expense
  }),
)
