import type { H3Event } from 'h3'
import { deleteCookie, getCookie, setCookie } from 'h3'
import { SignJWT, jwtVerify } from 'jose'
import { getUserById, type PublicUser } from '../services/auth'
import { unauthenticated } from './errors'

const SESSION_COOKIE = 'finanzas_session'
const SESSION_MAX_AGE = 7 * 24 * 60 * 60
const MIN_SECRET_BYTES = 32

function getSecret(): Uint8Array {
  const configured = process.env.NUXT_JWT_SECRET
  const secret = configured ? new TextEncoder().encode(configured) : new Uint8Array()

  if (secret.length < MIN_SECRET_BYTES) {
    throw new Error('NUXT_JWT_SECRET debe configurarse con al menos 32 bytes')
  }

  return secret
}

export function sessionCookieOptions() {
  const isLocal = process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test'

  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: !isLocal,
    path: '/',
  }
}

export async function createSessionToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecret())
}

export async function verifySessionToken(token: string): Promise<string> {
  const secret = getSecret()

  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ['HS256'],
    })
    if (typeof payload.sub !== 'string') {
      throw new Error('Sesión sin usuario')
    }
    return payload.sub
  } catch {
    throw unauthenticated('Sesión inválida o expirada')
  }
}

export function setSessionCookie(event: H3Event, token: string): void {
  setCookie(event, SESSION_COOKIE, token, {
    ...sessionCookieOptions(),
    maxAge: SESSION_MAX_AGE,
  })
}

export function clearSessionCookie(event: H3Event): void {
  deleteCookie(event, SESSION_COOKIE, sessionCookieOptions())
}

export async function requireUser(event: H3Event): Promise<PublicUser> {
  const token = getCookie(event, SESSION_COOKIE)
  if (!token) {
    throw unauthenticated()
  }

  const userId = await verifySessionToken(token)
  const user = getUserById(userId)
  if (!user) {
    throw unauthenticated()
  }

  return user
}
