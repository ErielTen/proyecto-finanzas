import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { categories, users, type User } from '../database/schema'
import type { CredentialsInput } from '../schemas/auth'
import { nowIso } from '../../shared/domain/dates'
import { getDb, withTransaction } from '../utils/database'
import { conflict, invalidCredentials } from '../utils/errors'

export interface PublicUser {
  id: string
  email: string
  createdAt: string
}

const DEFAULT_CATEGORIES = [
  { name: 'Necesidades', position: 1, percentageBp: 5000 },
  { name: 'Gustos', position: 2, percentageBp: 3000 },
  { name: 'Ahorro', position: 3, percentageBp: 2000 },
] as const

export function toPublicUser(user: Pick<User, 'id' | 'email' | 'createdAt'>): PublicUser {
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
  }
}

export async function registerUser(input: CredentialsInput): Promise<PublicUser> {
  const email = input.email.toLowerCase()
  const existing = getDb()
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .get()

  if (existing) {
    throw conflict('EMAIL_ALREADY_EXISTS', 'El email ya está registrado')
  }

  const passwordHash = await bcrypt.hash(input.password, 12)
  const now = nowIso()
  const user: User = {
    id: randomUUID(),
    email,
    passwordHash,
    createdAt: now,
    updatedAt: now,
  }

  withTransaction(() => {
    const current = getDb()
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .get()

    if (current) {
      throw conflict('EMAIL_ALREADY_EXISTS', 'El email ya está registrado')
    }

    getDb().insert(users).values(user).run()
    getDb()
      .insert(categories)
      .values(
        DEFAULT_CATEGORIES.map((category) => ({
          id: randomUUID(),
          userId: user.id,
          name: category.name,
          position: category.position,
          percentageBp: category.percentageBp,
          createdAt: now,
          updatedAt: now,
        })),
      )
      .run()
  })

  return toPublicUser(user)
}

export async function loginUser(input: CredentialsInput): Promise<PublicUser> {
  const email = input.email.toLowerCase()
  const user = getDb().select().from(users).where(eq(users.email, email)).get()

  if (!user) {
    throw invalidCredentials()
  }

  const matches = await bcrypt.compare(input.password, user.passwordHash)
  if (!matches) {
    throw invalidCredentials()
  }

  return toPublicUser(user)
}

export function getUserById(id: string): PublicUser | undefined {
  const user = getDb()
    .select({
      id: users.id,
      email: users.email,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, id))
    .get()

  return user ? toPublicUser(user) : undefined
}
