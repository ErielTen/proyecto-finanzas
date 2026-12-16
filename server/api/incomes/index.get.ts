import { defineEventHandler } from 'h3'
import { listIncomes } from '../../services/incomes'
import { requireUser } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'
import { parseMonthQuery } from '../../utils/http'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const month = parseMonthQuery(event)
    return listIncomes(user.id, month)
  }),
)
