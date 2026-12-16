import { defineEventHandler, getQuery } from 'h3'
import { monthLimitSchema } from '../../schemas/months'
import { listMonths } from '../../services/months'
import { requireUser } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const rawLimit = getQuery(event).limit
    const limit = rawLimit === undefined ? 12 : monthLimitSchema.parse(Number(rawLimit))
    return listMonths(user.id, limit)
  }),
)
