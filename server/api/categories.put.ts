import { defineEventHandler } from 'h3'
import { updateCategoriesSchema } from '../schemas/categories'
import { updateCategories } from '../services/categories'
import { requireUser } from '../utils/auth'
import { apiHandler } from '../utils/errors'
import { readJsonBody } from '../utils/http'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const input = await readJsonBody(event, updateCategoriesSchema)
    return updateCategories(user.id, input.categories)
  }),
)
