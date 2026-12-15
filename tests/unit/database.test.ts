import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import {
  closeDatabase,
  getDb,
  getSqlite,
  withTransaction,
} from '../../server/utils/database'

const directory = mkdtempSync(join(tmpdir(), 'finanzas-base-'))

beforeAll(() => {
  process.env.DATABASE_PATH = join(directory, 'test.db')
  migrate(getDb(), {
    migrationsFolder: resolve(process.cwd(), 'server/database/migrations'),
  })
})

afterAll(() => {
  closeDatabase()
  rmSync(directory, { recursive: true, force: true })
})

describe('base de datos', () => {
  it('crea las siete tablas del MVP', () => {
    const rows = getSqlite()
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all() as { name: string }[]

    const businessTables = rows
      .map((row) => row.name)
      .filter((name) => !name.startsWith('__drizzle'))

    expect(businessTables).toEqual([
      'categories',
      'expenses',
      'income_allocations',
      'incomes',
      'month_category_balances',
      'month_closures',
      'users',
    ])
  })

  it('activa las claves foráneas y synchronous NORMAL', () => {
    expect(getSqlite().pragma('foreign_keys', { simple: true })).toBe(1)
    expect(getSqlite().pragma('synchronous', { simple: true })).toBe(1)
  })

  it('revierte una transacción fallida', () => {
    const now = new Date().toISOString()
    expect(() =>
      withTransaction(() => {
        getSqlite()
          .prepare(
            'INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
          )
          .run('user-rollback', 'rollback@example.com', 'hash', now, now)
        throw new Error('fallo simulado')
      }),
    ).toThrow('fallo simulado')

    const row = getSqlite()
      .prepare('SELECT COUNT(*) AS count FROM users WHERE id = ?')
      .get('user-rollback') as { count: number }
    expect(row.count).toBe(0)
  })

  it('rechaza porcentajes fuera de rango', () => {
    const now = new Date().toISOString()
    getSqlite()
      .prepare(
        'INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run('user-1', 'demo@example.com', 'hash', now, now)

    expect(() =>
      getSqlite()
        .prepare(
          'INSERT INTO categories (id, user_id, name, position, percentage_bp, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        )
        .run('category-1', 'user-1', 'Vivienda', 1, 10001, now, now),
    ).toThrow()
  })
})
