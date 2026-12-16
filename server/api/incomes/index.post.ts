import { defineEventHandler, setResponseStatus } from 'h3'
import { createIncomeSchema } from '../../schemas/incomes'
import { createIncome } from '../../services/incomes'
import { requireUser } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'
import { readJsonBody } from '../../utils/http'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const input = await readJsonBody(event, createIncomeSchema)
    const income = createIncome(user.id, input)
    setResponseStatus(event, 201)
    return income
  }),
)
