import { defineEventHandler } from 'h3'
import { listExpenses } from '../../services/expenses'
import { requireUser } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'
import { parseMonthQuery } from '../../utils/http'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const month = parseMonthQuery(event)
    return listExpenses(user.id, month)
  }),
)
