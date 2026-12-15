import type { H3Event } from 'h3'
import { deleteCookie, getCookie, setCookie } from 'h3'
import { SignJWT, jwtVerify } from 'jose'
import { getUserById, type PublicUser } from '../services/auth'
import { unauthenticated } from './errors'

const SESSION_COOKIE = 'finanzas_session'
const SESSION_MAX_AGE = 7 * 24 * 60 * 60
const DEV_SECRET = 'dev-only-secret-change-me-32-bytes!!'

function getSecret(): Uint8Array {
  const configured = process.env.NUXT_JWT_SECRET
  if (configured && configured.length >= 32) {
    return new TextEncoder().encode(configured)
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('NUXT_JWT_SECRET debe tener al menos 32 caracteres en producción')
  }

  return new TextEncoder().encode(DEV_SECRET)
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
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
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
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
    ...cookieOptions(),
    maxAge: SESSION_MAX_AGE,
  })
}

export function clearSessionCookie(event: H3Event): void {
  deleteCookie(event, SESSION_COOKIE, cookieOptions())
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
