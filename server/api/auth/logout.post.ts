import { defineEventHandler, setResponseStatus } from 'h3'
import { clearSessionCookie } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'

export default defineEventHandler((event) =>
  apiHandler(event, () => {
    clearSessionCookie(event)
    setResponseStatus(event, 204)
    return null
  }),
)
