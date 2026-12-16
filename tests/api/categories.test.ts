import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { allocateIncome } from '../../shared/domain/money'
import { closeDatabase, getDb, getSqlite } from '../../server/utils/database'

const directory = mkdtempSync(join(tmpdir(), 'finanzas-categories-'))
process.env.DATABASE_PATH = join(directory, 'test.db')
process.env.NUXT_JWT_SECRET = 'test-secret-with-at-least-32-characters!!'

migrate(getDb(), {
  migrationsFolder: resolve(process.cwd(), 'server/database/migrations'),
})
closeDatabase()

interface CategoryRow {
  id: string
  name: string
  position: number
  percentage_bp: number
}

interface CategoryOverride {
  name?: string
  percentageBp?: number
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

async function register(email: string, password: string) {
  const response = await request('/api/auth/register', {
    method: 'POST',
    body: { email, password },
  })
  expect(response.status).toBe(201)
  const body = response.body as { user: { id: string } }
  return {
    userId: body.user.id,
    cookie: sessionCookie(response.setCookie),
  }
}

function rowsFor(userId: string): CategoryRow[] {
  return getSqlite()
    .prepare(
      'SELECT id, name, position, percentage_bp FROM categories WHERE user_id = ? ORDER BY position',
    )
    .all(userId) as CategoryRow[]
}

function buildPayload(rows: CategoryRow[], overrides: CategoryOverride[] = []) {
  return {
    categories: rows.map((row, index) => {
      const override = overrides[index]
      return {
        id: row.id,
        name: override?.name ?? row.name,
        percentageBp: override?.percentageBp ?? row.percentage_bp,
      }
    }),
  }
}

function putCategories(cookie: string, payload: unknown) {
  return request('/api/categories', {
    method: 'PUT',
    headers: { cookie },
    body: payload,
  })
}

function snapshotFor(userId: string): string {
  return JSON.stringify(rowsFor(userId))
}

describe('API de categorías', async () => {
  afterAll(() => {
    closeDatabase()
    rmSync(directory, { recursive: true, force: true })
  })

  await setup({ server: true, build: true })

  let cookieA = ''
  let cookieB = ''
  let userA = ''
  let userB = ''

  beforeAll(async () => {
    const first = await register('ana-categorias@example.com', 'secreto123')
    const second = await register('bruno-categorias@example.com', 'secreto123')
    userA = first.userId
    cookieA = first.cookie
    userB = second.userId
    cookieB = second.cookie
  })

  it('devuelve exactamente tres categorías propias y ordenadas', async () => {
    const response = await request('/api/categories', {
      headers: { cookie: cookieA },
    })

    expect(response.status).toBe(200)
    const body = response.body as {
      data: { name: string; position: number; percentageBp: number }[]
      sumPercentageBp: number
    }
    expect(body.sumPercentageBp).toBe(10_000)
    expect(body.data).toMatchObject([
      { name: 'Necesidades', position: 1, percentageBp: 5000 },
      { name: 'Gustos', position: 2, percentageBp: 3000 },
      { name: 'Ahorro', position: 3, percentageBp: 2000 },
    ])
  })

  it('rechaza peticiones sin sesión', async () => {
    const get = await request('/api/categories')
    expect(get.status).toBe(401)
    expect((get.body as { error: { code: string } }).error.code).toBe('UNAUTHENTICATED')

    const put = await request('/api/categories', {
      method: 'PUT',
      body: { categories: [] },
    })
    expect(put.status).toBe(401)
  })

  it('rechaza 2 o 4 categorías y IDs repetidos sin escribir', async () => {
    const rows = rowsFor(userA)
    const snapshot = snapshotFor(userA)
    const valid = buildPayload(rows).categories

    const two = await putCategories(cookieA, { categories: valid.slice(0, 2) })
    expect(two.status).toBe(422)
    expect((two.body as { error: { code: string } }).error.code).toBe('VALIDATION_ERROR')

    const four = await putCategories(cookieA, {
      categories: [
        ...valid,
        { ...valid[0], id: randomUUID(), name: 'Extra' },
      ],
    })
    expect(four.status).toBe(422)
    expect((four.body as { error: { code: string } }).error.code).toBe('VALIDATION_ERROR')

    const duplicatedIds = await putCategories(cookieA, {
      categories: [valid[0], valid[0], valid[2]],
    })
    expect(duplicatedIds.status).toBe(422)
    expect((duplicatedIds.body as { error: { code: string } }).error.code).toBe('VALIDATION_ERROR')

    expect(snapshotFor(userA)).toBe(snapshot)
  })

  it('rechaza porcentajes con suma distinta de 10000 bp o fuera de rango', async () => {
    const rows = rowsFor(userA)
    const snapshot = snapshotFor(userA)

    const sumBelow = await putCategories(
      cookieA,
      buildPayload(rows, [
        { percentageBp: 4999 },
        { percentageBp: 3000 },
        { percentageBp: 2000 },
      ]),
    )
    expect(sumBelow.status).toBe(422)
    expect((sumBelow.body as { error: { code: string } }).error.code).toBe(
      'PERCENTAGES_SUM_INVALID',
    )

    const sumAbove = await putCategories(
      cookieA,
      buildPayload(rows, [
        { percentageBp: 5001 },
        { percentageBp: 3000 },
        { percentageBp: 2000 },
      ]),
    )
    expect(sumAbove.status).toBe(422)
    expect((sumAbove.body as { error: { code: string } }).error.code).toBe(
      'PERCENTAGES_SUM_INVALID',
    )

    const negative = await putCategories(
      cookieA,
      buildPayload(rows, [
        { percentageBp: -1 },
        { percentageBp: 5001 },
        { percentageBp: 5000 },
      ]),
    )
    expect(negative.status).toBe(422)
    expect((negative.body as { error: { code: string } }).error.code).toBe(
      'VALIDATION_ERROR',
    )

    const aboveHundred = await putCategories(
      cookieA,
      buildPayload(rows, [
        { percentageBp: 10_001 },
        { percentageBp: 0 },
        { percentageBp: 0 },
      ]),
    )
    expect(aboveHundred.status).toBe(422)
    expect((aboveHundred.body as { error: { code: string } }).error.code).toBe(
      'VALIDATION_ERROR',
    )

    expect(snapshotFor(userA)).toBe(snapshot)
  })

  it('rechaza nombres duplicados sin distinguir mayúsculas ni espacios', async () => {
    const rows = rowsFor(userA)
    const snapshot = snapshotFor(userA)

    const response = await putCategories(
      cookieA,
      buildPayload(rows, [
        { name: rows[0]?.name },
        { name: ` ${rows[0]?.name.toLowerCase()} ` },
        { name: rows[2]?.name },
      ]),
    )

    expect(response.status).toBe(409)
    expect((response.body as { error: { code: string } }).error.code).toBe(
      'CATEGORY_NAME_ALREADY_EXISTS',
    )
    expect(snapshotFor(userA)).toBe(snapshot)
  })

  it('responde 404 si un ID de categoría pertenece a otro usuario', async () => {
    const rowsA = rowsFor(userA)
    const rowsB = rowsFor(userB)
    const snapshotA = snapshotFor(userA)
    const snapshotB = snapshotFor(userB)
    const payload = buildPayload(rowsA)
    const foreignId = rowsB[0]?.id
    expect(foreignId).toBeTruthy()
    payload.categories[0]!.id = foreignId!
    payload.categories[1]!.name = payload.categories[0]!.name

    const response = await putCategories(cookieA, payload)

    expect(response.status).toBe(404)
    expect((response.body as { error: { code: string } }).error.code).toBe('NOT_FOUND')
    expect(snapshotFor(userA)).toBe(snapshotA)
    expect(snapshotFor(userB)).toBe(snapshotB)

    const listB = await request('/api/categories', { headers: { cookie: cookieB } })
    expect(listB.status).toBe(200)
    expect((listB.body as { data: { name: string }[] }).data[0]?.name).toBe('Necesidades')
  })

  it('responde 400 si un ID del cuerpo no es un UUID', async () => {
    const rows = rowsFor(userA)
    const snapshot = snapshotFor(userA)
    const payload = buildPayload(rows)
    payload.categories[0]!.id = 'no-es-uuid'

    const response = await putCategories(cookieA, payload)

    expect(response.status).toBe(400)
    expect((response.body as { error: { code: string } }).error.code).toBe('BAD_REQUEST')
    expect(snapshotFor(userA)).toBe(snapshot)
  })

  it('rechaza JSON malformado y contenido que no es JSON', async () => {
    const malformed = await request('/api/categories', {
      method: 'PUT',
      headers: { cookie: cookieA, 'content-type': 'application/json' },
      body: '{',
    })
    expect(malformed.status).toBe(400)
    expect((malformed.body as { error: { code: string } }).error.code).toBe('BAD_REQUEST')

    const wrongType = await request('/api/categories', {
      method: 'PUT',
      headers: { cookie: cookieA, 'content-type': 'text/plain' },
      body: '{}',
    })
    expect(wrongType.status).toBe(415)
    expect((wrongType.body as { error: { code: string } }).error.code).toBe(
      'UNSUPPORTED_MEDIA_TYPE',
    )
  })

  it('permite intercambiar y rotar nombres sin chocar con el índice único', async () => {
    const user = await register('carla-categorias@example.com', 'secreto123')
    const initial = rowsFor(user.userId)
    const swapped = await putCategories(user.cookie, {
      categories: [
        { id: initial[0]?.id, name: initial[1]?.name, percentageBp: initial[0]?.percentage_bp },
        { id: initial[1]?.id, name: initial[0]?.name, percentageBp: initial[1]?.percentage_bp },
        { id: initial[2]?.id, name: initial[2]?.name, percentageBp: initial[2]?.percentage_bp },
      ],
    })

    expect(swapped.status).toBe(200)
    expect(rowsFor(user.userId).map((row) => row.name)).toEqual([
      initial[1]?.name,
      initial[0]?.name,
      initial[2]?.name,
    ])

    const current = rowsFor(user.userId)
    const rotated = await putCategories(user.cookie, {
      categories: current.map((row, index) => ({
        id: row.id,
        name: current[(index + 1) % current.length]?.name,
        percentageBp: row.percentage_bp,
      })),
    })

    expect(rotated.status).toBe(200)
    expect(rowsFor(user.userId).map((row) => row.name)).toEqual([
      current[1]?.name,
      current[2]?.name,
      current[0]?.name,
    ])
  })

  it('guarda nombres recortados y porcentajes válidos en una transacción', async () => {
    const rows = rowsFor(userA)
    const response = await putCategories(cookieA, {
      categories: [
        { id: rows[0]?.id, name: '  Vivienda  ', percentageBp: 5000 },
        { id: rows[1]?.id, name: 'Ocio', percentageBp: 3000 },
        { id: rows[2]?.id, name: 'Ahorro', percentageBp: 2000 },
      ],
    })

    expect(response.status).toBe(200)
    const body = response.body as {
      data: { id: string; name: string; position: number; percentageBp: number }[]
      sumPercentageBp: number
    }
    expect(body.sumPercentageBp).toBe(10_000)
    expect(body.data).toMatchObject([
      { id: rows[0]?.id, name: 'Vivienda', position: 1, percentageBp: 5000 },
      { id: rows[1]?.id, name: 'Ocio', position: 2, percentageBp: 3000 },
      { id: rows[2]?.id, name: 'Ahorro', position: 3, percentageBp: 2000 },
    ])
    expect(rowsFor(userA).map((row) => row.name)).toEqual(['Vivienda', 'Ocio', 'Ahorro'])
  })

  it('no recalcula asignaciones ni saldos de meses cerrados', async () => {
    const rows = rowsFor(userA)
    const db = getSqlite()
    const now = '2026-12-15T12:00:00.000Z'
    const openIncomeId = randomUUID()
    const closedIncomeId = randomUUID()
    const closureId = randomUUID()

    const insertIncome = db.prepare(
      `INSERT INTO incomes
        (id, user_id, amount_cents, occurred_on, year_month, description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    const insertAllocation = db.prepare(
      `INSERT INTO income_allocations
        (income_id, category_id, percentage_bp, amount_cents)
       VALUES (?, ?, ?, ?)`,
    )
    const insertClosure = db.prepare(
      `INSERT INTO month_closures (id, user_id, year_month, closed_at, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    const insertBalance = db.prepare(
      `INSERT INTO month_category_balances
        (closure_id, category_id, percentage_bp, carry_in_cents, assigned_cents, spent_cents, closing_balance_cents)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )

    insertIncome.run(openIncomeId, userA, 100_000, '2026-12-01', '2026-12', 'Salario', now, now)
    insertIncome.run(closedIncomeId, userA, 100_000, '2026-11-01', '2026-11', 'Salario', now, now)
    insertClosure.run(closureId, userA, '2026-11', now, now)

    const allocationAmounts = [50_000, 30_000, 20_000]
    rows.forEach((row, index) => {
      insertAllocation.run(openIncomeId, row.id, row.percentage_bp, allocationAmounts[index])
      insertAllocation.run(closedIncomeId, row.id, row.percentage_bp, allocationAmounts[index])
      insertBalance.run(closureId, row.id, row.percentage_bp, 0, 50_000, 10_000, 40_000)
    })

    const snapshotAllocations = () =>
      JSON.stringify(
        db
          .prepare(
            `SELECT income_id, category_id, percentage_bp, amount_cents
             FROM income_allocations
             WHERE income_id IN (SELECT id FROM incomes WHERE user_id = ?)
             ORDER BY income_id, category_id`,
          )
          .all(userA),
      )
    const snapshotBalances = () =>
      JSON.stringify(
        db
          .prepare(
            `SELECT closure_id, category_id, percentage_bp, carry_in_cents,
                    assigned_cents, spent_cents, closing_balance_cents
             FROM month_category_balances
             WHERE closure_id = ?
             ORDER BY category_id`,
          )
          .all(closureId),
      )

    const allocationsBefore = snapshotAllocations()
    const balancesBefore = snapshotBalances()

    const response = await putCategories(
      cookieA,
      buildPayload(rows, [
        { percentageBp: 4000 },
        { percentageBp: 4000 },
        { percentageBp: 2000 },
      ]),
    )

    expect(response.status).toBe(200)
    expect(rowsFor(userA).map((row) => row.percentage_bp)).toEqual([4000, 4000, 2000])
    expect(snapshotAllocations()).toBe(allocationsBefore)
    expect(snapshotBalances()).toBe(balancesBefore)
    expect(allocateIncome(100_000, [4000, 4000, 2000])).toEqual([40_000, 40_000, 20_000])
  })
})
