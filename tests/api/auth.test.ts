import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { closeDatabase, getDb, getSqlite } from '../../server/utils/database'

const directory = mkdtempSync(join(tmpdir(), 'finanzas-auth-'))
process.env.DATABASE_PATH = join(directory, 'test.db')
process.env.NUXT_JWT_SECRET = 'test-secret-with-at-least-32-characters!!'

migrate(getDb(), {
  migrationsFolder: resolve(process.cwd(), 'server/database/migrations'),
})
closeDatabase()

type ErrorBody = {
  error: {
    code: string
    message: string
    details?: { field: string; message: string }[]
  }
}

type RequestOptions = {
  method?: string
  body?: unknown
  headers?: Record<string, string>
}

async function request(path: string, options: RequestOptions = {}) {
  const headers: Record<string, string> = { ...options.headers }
  let body: BodyInit | undefined

  if (options.body !== undefined) {
    if (typeof options.body === 'string') {
      body = options.body
    } else {
      body = JSON.stringify(options.body)
      if (!Object.keys(headers).some((key) => key.toLowerCase() === 'content-type')) {
        headers['content-type'] = 'application/json'
      }
    }
  }

  const response = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    body,
  })

  let data: unknown = null
  if (response.status !== 204) {
    data = await response.json()
  }

  return {
    status: response.status,
    body: data,
    setCookie: response.headers.get('set-cookie'),
  }
}

function sessionCookie(setCookie: string | null): string {
  return setCookie?.split(';')[0] ?? ''
}

function postCredentials(email: string, password: string) {
  return request('/api/auth/register', {
    method: 'POST',
    body: { email, password },
  })
}

describe('API de autenticación', async () => {
  afterAll(() => {
    closeDatabase()
    rmSync(directory, { recursive: true, force: true })
  })

  await setup({ server: true, build: true })

  it('registra, crea tres categorías, cookie HttpOnly y devuelve 201', async () => {
    const response = await postCredentials('Ana@Example.com', 'secreto123')

    expect(response.status).toBe(201)
    const body = response.body as { user: { id: string; email: string; createdAt: string } }
    expect(body.user.email).toBe('ana@example.com')
    expect(body.user.id).toBeTruthy()
    expect(response.setCookie).toMatch(/finanzas_session=/)
    expect(response.setCookie).toMatch(/HttpOnly/i)
    expect(response.setCookie).toMatch(/SameSite=Lax/i)
    expect(response.setCookie).toMatch(/Path=\//i)

    const cookie = sessionCookie(response.setCookie)
    const me = await request('/api/auth/me', {
      headers: { cookie },
    })
    expect(me.status).toBe(200)
    expect((me.body as { user: { email: string } }).user.email).toBe('ana@example.com')

    const categories = getSqlite()
      .prepare(
        'SELECT name, position, percentage_bp FROM categories WHERE user_id = ? ORDER BY position',
      )
      .all(body.user.id) as { name: string; position: number; percentage_bp: number }[]
    expect(categories).toEqual([
      { name: 'Necesidades', position: 1, percentage_bp: 5000 },
      { name: 'Gustos', position: 2, percentage_bp: 3000 },
      { name: 'Ahorro', position: 3, percentage_bp: 2000 },
    ])

    const stored = getSqlite()
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(body.user.id) as { password_hash: string }
    expect(stored.password_hash).not.toBe('secreto123')
    expect(stored.password_hash).toMatch(/^\$2[aby]\$12\$/)
  })

  it('rechaza email duplicado sin distinguir mayúsculas', async () => {
    const countUsers = () =>
      (getSqlite().prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number })
        .count
    const before = countUsers()

    const response = await postCredentials('ANA@example.com', 'secreto123')

    expect(response.status).toBe(409)
    expect((response.body as ErrorBody).error.code).toBe('EMAIL_ALREADY_EXISTS')
    expect(countUsers()).toBe(before)
  })

  it('valida email y contraseña con 422 VALIDATION_ERROR', async () => {
    const invalidEmail = await postCredentials('no-es-email', 'secreto123')
    expect(invalidEmail.status).toBe(422)
    expect((invalidEmail.body as ErrorBody).error.code).toBe('VALIDATION_ERROR')
    expect((invalidEmail.body as ErrorBody).error.details?.[0]?.field).toBe('email')
    expect(invalidEmail.setCookie).toBeNull()

    const shortPassword = await postCredentials('corta@example.com', '1234567')
    expect(shortPassword.status).toBe(422)
    expect((shortPassword.body as ErrorBody).error.details?.[0]?.field).toBe('password')

    const longUtf8Password = await postCredentials('bytes@example.com', 'á'.repeat(40))
    expect(longUtf8Password.status).toBe(422)
    expect((longUtf8Password.body as ErrorBody).error.code).toBe('VALIDATION_ERROR')
  })

  it('hace login, me y logout con cookie', async () => {
    const login = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'ana@example.com', password: 'secreto123' },
    })
    expect(login.status).toBe(200)
    expect(login.setCookie).toMatch(/finanzas_session=/)
    const cookie = sessionCookie(login.setCookie)

    const me = await request('/api/auth/me', { headers: { cookie } })
    expect(me.status).toBe(200)

    const logout = await request('/api/auth/logout', {
      method: 'POST',
      headers: { cookie },
    })
    expect(logout.status).toBe(204)
    expect(logout.setCookie).toMatch(/finanzas_session=;/)

    const afterLogout = await request('/api/auth/me')
    expect(afterLogout.status).toBe(401)
    expect((afterLogout.body as ErrorBody).error.code).toBe('UNAUTHENTICATED')
  })

  it('rechaza credenciales incorrectas y peticiones sin sesión', async () => {
    const wrong = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'ana@example.com', password: 'incorrecta' },
    })
    expect(wrong.status).toBe(401)
    expect((wrong.body as ErrorBody).error.code).toBe('INVALID_CREDENTIALS')

    const anonymous = await request('/api/auth/me')
    expect(anonymous.status).toBe(401)
    expect((anonymous.body as ErrorBody).error.code).toBe('UNAUTHENTICATED')

    const tampered = await request('/api/auth/me', {
      headers: { cookie: 'finanzas_session=token-invalido' },
    })
    expect(tampered.status).toBe(401)
    expect((tampered.body as ErrorBody).error.code).toBe('UNAUTHENTICATED')
  })

  it('aisla las sesiones de dos usuarios', async () => {
    const loginA = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'ana@example.com', password: 'secreto123' },
    })
    const cookieA = sessionCookie(loginA.setCookie)

    const registerB = await postCredentials('luis@example.com', 'otraClave123')
    expect(registerB.status).toBe(201)
    const cookieB = sessionCookie(registerB.setCookie)

    const meA = await request('/api/auth/me', { headers: { cookie: cookieA } })
    const meB = await request('/api/auth/me', { headers: { cookie: cookieB } })

    expect(meA.status).toBe(200)
    expect(meB.status).toBe(200)
    expect((meA.body as { user: { email: string } }).user.email).toBe('ana@example.com')
    expect((meB.body as { user: { email: string } }).user.email).toBe('luis@example.com')
  })

  it('responde 400 BAD_REQUEST ante JSON mal formado', async () => {
    const response = await request('/api/auth/register', {
      method: 'POST',
      body: '{',
      headers: { 'content-type': 'application/json' },
    })

    expect(response.status).toBe(400)
    expect((response.body as ErrorBody).error.code).toBe('BAD_REQUEST')
  })

  it('responde 415 si el registro no envía application/json', async () => {
    const response = await request('/api/auth/register', {
      method: 'POST',
      body: 'email=ana@example.com',
      headers: { 'content-type': 'text/plain' },
    })

    expect(response.status).toBe(415)
    expect((response.body as ErrorBody).error.code).toBe('UNSUPPORTED_MEDIA_TYPE')
  })

  it('el logout no requiere sesión', async () => {
    const response = await request('/api/auth/logout', { method: 'POST' })
    expect(response.status).toBe(204)
  })
})
