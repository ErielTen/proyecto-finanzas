import { afterEach, describe, expect, it } from 'vitest'
import { credentialsSchema } from '../../server/schemas/auth'
import {
  createSessionToken,
  sessionCookieOptions,
  verifySessionToken,
} from '../../server/utils/auth'

const originalSecret = process.env.NUXT_JWT_SECRET
const originalNodeEnv = process.env.NODE_ENV

afterEach(() => {
  if (originalSecret === undefined) {
    delete process.env.NUXT_JWT_SECRET
  } else {
    process.env.NUXT_JWT_SECRET = originalSecret
  }

  if (originalNodeEnv === undefined) {
    delete process.env.NODE_ENV
  } else {
    process.env.NODE_ENV = originalNodeEnv
  }
})

describe('cookie de sesión', () => {
  it('activa Secure fuera de development y test, incluso sin NODE_ENV', () => {
    process.env.NODE_ENV = 'production'
    expect(sessionCookieOptions().secure).toBe(true)

    delete process.env.NODE_ENV
    expect(sessionCookieOptions().secure).toBe(true)

    process.env.NODE_ENV = 'development'
    expect(sessionCookieOptions().secure).toBe(false)

    process.env.NODE_ENV = 'test'
    expect(sessionCookieOptions().secure).toBe(false)
  })
})

describe('sesión JWT', () => {
  it('firma y verifica un token con un secreto de al menos 32 bytes', async () => {
    process.env.NUXT_JWT_SECRET = 'a'.repeat(32)
    const token = await createSessionToken('user-1')

    await expect(verifySessionToken(token)).resolves.toBe('user-1')
  })

  it('falla cerrado si el secreto falta o es demasiado corto', async () => {
    delete process.env.NUXT_JWT_SECRET
    await expect(createSessionToken('user-1')).rejects.toThrow('32 bytes')
    await expect(verifySessionToken('token')).rejects.toThrow('32 bytes')

    process.env.NUXT_JWT_SECRET = 'a'.repeat(31)
    await expect(createSessionToken('user-1')).rejects.toThrow('32 bytes')
    await expect(verifySessionToken('token')).rejects.toThrow('32 bytes')
  })

  it('rechaza un token firmado con otro secreto', async () => {
    process.env.NUXT_JWT_SECRET = 'a'.repeat(32)
    const token = await createSessionToken('user-1')

    process.env.NUXT_JWT_SECRET = 'b'.repeat(32)
    await expect(verifySessionToken(token)).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
      statusCode: 401,
    })
  })
})

describe('validación de credenciales', () => {
  it('acepta contraseñas de hasta 72 bytes UTF-8', () => {
    expect(
      credentialsSchema.safeParse({ email: ' user@example.com ', password: 'a'.repeat(72) }).success,
    ).toBe(true)
    expect(
      credentialsSchema.safeParse({ email: 'user@example.com', password: 'á'.repeat(36) }).success,
    ).toBe(true)
  })

  it('rechaza contraseñas de más de 72 bytes UTF-8', () => {
    expect(
      credentialsSchema.safeParse({ email: 'user@example.com', password: 'a'.repeat(73) }).success,
    ).toBe(false)
    expect(
      credentialsSchema.safeParse({ email: 'user@example.com', password: 'á'.repeat(37) }).success,
    ).toBe(false)
  })
})
