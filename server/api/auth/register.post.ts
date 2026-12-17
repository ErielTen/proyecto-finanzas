import { defineEventHandler, setResponseStatus } from 'h3'
import { credentialsSchema } from '../../schemas/auth'
import { registerUser } from '../../services/auth'
import { createSessionToken, setSessionCookie } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'
import { readJsonBody } from '../../utils/http'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const input = await readJsonBody(event, credentialsSchema)
    const user = await registerUser(input)
    const token = await createSessionToken(user.id)
    setSessionCookie(event, token)
    setResponseStatus(event, 201)
    return { user }
  }),
)
