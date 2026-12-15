import { defineEventHandler } from 'h3'
import { requireUser } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'

export default defineEventHandler((event) =>
  apiHandler(event, async () => ({ user: await requireUser(event) })),
)
