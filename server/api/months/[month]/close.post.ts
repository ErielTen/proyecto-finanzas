import { z } from 'zod'
import { defineEventHandler, getRouterParam } from 'h3'
import { isValidMonth } from '../../../../shared/domain/dates'
import { closeMonth } from '../../../services/months'
import { requireUser } from '../../../utils/auth'
import { apiHandler, badRequest, unprocessable } from '../../../utils/errors'
import { readJsonBody } from '../../../utils/http'

const confirmationBodySchema = z.object({ confirm: z.unknown().optional() })

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const month = getRouterParam(event, 'month')
    if (!month || !isValidMonth(month)) throw badRequest('Mes inválido')

    const body = await readJsonBody(event, confirmationBodySchema)
    if (body.confirm !== true) {
      throw unprocessable('CONFIRMATION_REQUIRED', 'Se requiere confirmación')
    }

    return closeMonth(user.id, month)
  }),
)
