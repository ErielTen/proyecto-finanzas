import { defineEventHandler } from 'h3'
import { updateIncomeSchema } from '../../schemas/incomes'
import { updateIncome } from '../../services/incomes'
import { requireUser } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'
import { parseUuidParam, readJsonBody } from '../../utils/http'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const id = parseUuidParam(event, 'id', 'ID de ingreso inválido')
    const input = await readJsonBody(event, updateIncomeSchema)
    return updateIncome(user.id, id, input)
  }),
)
