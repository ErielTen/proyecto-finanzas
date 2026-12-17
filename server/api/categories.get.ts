import { defineEventHandler } from 'h3'
import { listCategories } from '../services/categories'
import { requireUser } from '../utils/auth'
import { apiHandler } from '../utils/errors'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    return listCategories(user.id)
  }),
)
