import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { closeMonth, getMonth, listMonths } from '../../server/services/months'
import { toDateInPanama, toMonthInPanama } from '../../shared/domain/dates'
import { closeDatabase, getDb, getSqlite } from '../../server/utils/database'

const directory = mkdtempSync(join(tmpdir(), 'finanzas-months-'))
process.env.DATABASE_PATH = join(directory, 'test.db')
process.env.NUXT_JWT_SECRET = 'test-secret-with-at-least-32-characters!!'

migrate(getDb(), {
  migrationsFolder: resolve(process.cwd(), 'server/database/migrations'),
})
closeDatabase()

interface UserFixture {
  id: string
  categories: { id: string; name: string; position: number; percentageBp: number }[]
}

function createUser(): UserFixture {
  const userId = randomUUID()
  const now = new Date().toISOString()
  getSqlite()
    .prepare(
      `INSERT INTO users (id, email, password_hash, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(userId, `${userId}@example.com`, 'test-hash', now, now)

  const categories = [
    { name: 'Necesidades', percentageBp: 5000 },
    { name: 'Gustos', percentageBp: 3000 },
    { name: 'Ahorro', percentageBp: 2000 },
  ].map((category, index) => ({
    ...category,
    id: randomUUID(),
    position: index + 1,
  }))

  const insertCategory = getSqlite().prepare(
    `INSERT INTO categories (id, user_id, name, position, percentage_bp, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
  for (const category of categories) {
    insertCategory.run(
      category.id,
      userId,
      category.name,
      category.position,
      category.percentageBp,
      now,
      now,
    )
  }

  return { id: userId, categories }
}

function addIncome(user: UserFixture, month: string, allocations: number[]): void {
  const incomeId = randomUUID()
  const amountCents = allocations.reduce((total, amount) => total + amount, 0)
  const occurredOn = `${month}-15`
  const now = new Date().toISOString()
  getSqlite()
    .prepare(
      `INSERT INTO incomes (id, user_id, amount_cents, occurred_on, year_month, description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
    )
    .run(incomeId, user.id, amountCents, occurredOn, month, now, now)

  const insertAllocation = getSqlite().prepare(
    `INSERT INTO income_allocations (income_id, category_id, percentage_bp, amount_cents)
     VALUES (?, ?, ?, ?)`,
  )
  for (const [index, category] of user.categories.entries()) {
    insertAllocation.run(
      incomeId,
      category.id,
      category.percentageBp,
      allocations[index] ?? 0,
    )
  }
}

function addExpenses(user: UserFixture, month: string, amounts: number[]): void {
  const now = new Date().toISOString()
  const insertExpense = getSqlite().prepare(
    `INSERT INTO expenses (id, user_id, category_id, amount_cents, occurred_on, year_month, description, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
  )
  for (const [index, category] of user.categories.entries()) {
    const amountCents = amounts[index] ?? 0
    if (amountCents === 0) continue
    insertExpense.run(
      randomUUID(),
      user.id,
      category.id,
      amountCents,
      `${month}-20`,
      month,
      now,
      now,
    )
  }
}

function closureCount(userId: string, month: string): number {
  const row = getSqlite()
    .prepare('SELECT COUNT(*) AS count FROM month_closures WHERE user_id = ? AND year_month = ?')
    .get(userId, month) as { count: number }
  return row.count
}

function balanceCount(userId: string, month: string): number {
  const row = getSqlite()
    .prepare(
      `SELECT COUNT(*) AS count
       FROM month_category_balances b
       JOIN month_closures c ON c.id = b.closure_id
       WHERE c.user_id = ? AND c.year_month = ?`,
    )
    .get(userId, month) as { count: number }
  return row.count
}

type ApiRequestOptions = {
  method?: string
  body?: unknown
  headers?: Record<string, string>
}

interface ErrorBody {
  error: { code: string; message: string }
}

async function apiRequest(path: string, options: ApiRequestOptions = {}) {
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
  const responseBody: unknown = response.status === 204 ? null : await response.json()

  return { status: response.status, body: responseBody, setCookie: response.headers.get('set-cookie') }
}

async function registerApiUser() {
  const response = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: { email: `${randomUUID()}@example.com`, password: 'secreto123' },
  })
  expect(response.status).toBe(201)
  const cookie = response.setCookie?.split(';')[0] ?? ''
  return { userId: (response.body as { user: { id: string } }).user.id, cookie }
}

async function getApiCategories(cookie: string) {
  const response = await apiRequest('/api/categories', { headers: { cookie } })
  expect(response.status).toBe(200)
  return (response.body as { data: { id: string; name: string }[] }).data
}

function movementCount(table: 'incomes' | 'expenses', userId: string): number {
  const row = getSqlite()
    .prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE user_id = ?`)
    .get(userId) as { count: number }
  return row.count
}

describe('servicio de meses', async () => {
  afterAll(() => {
    closeDatabase()
    rmSync(directory, { recursive: true, force: true })
  })
  await setup({ server: true, build: true })

  it('AC-CIE-01 calcula la fórmula por categoría y mantiene deuda separada', () => {
    const user = createUser()
    addIncome(user, '2020-01', [150_000, 90_000, 60_000])
    addExpenses(user, '2020-01', [160_000, 80_000, 50_000])

    const closure = closeMonth(user.id, '2020-01')

    expect(closure.categories.map((category) => category.availableCents)).toEqual([
      -10_000,
      10_000,
      10_000,
    ])
    expect(closure.totals).toMatchObject({ debtCents: 10_000, surplusCents: 20_000 })
    expect(balanceCount(user.id, '2020-01')).toBe(3)
  })

  it('AC-CIE-03 devuelve el cierre existente sin duplicar registros', () => {
    const user = createUser()
    addIncome(user, '2020-01', [150_000, 90_000, 60_000])

    const first = closeMonth(user.id, '2020-01')
    const second = closeMonth(user.id, '2020-01')

    expect(second).toEqual(first)
    expect(closureCount(user.id, '2020-01')).toBe(1)
    expect(balanceCount(user.id, '2020-01')).toBe(3)
  })

  it('AC-CIE-04 bloquea cierres fuera de orden y arrastra el último cierre', () => {
    const user = createUser()
    addIncome(user, '2020-01', [150_000, 90_000, 60_000])
    addExpenses(user, '2020-01', [160_000, 80_000, 50_000])
    addIncome(user, '2020-02', [150_000, 90_000, 60_000])
    addExpenses(user, '2020-02', [130_000, 90_000, 60_000])

    expect(getMonth(user.id, '2020-02').canClose).toBe(false)
    expect(() => closeMonth(user.id, '2020-02')).toThrow(
      expect.objectContaining({ code: 'MONTH_STATE_CONFLICT' }),
    )

    closeMonth(user.id, '2020-01')
    const february = closeMonth(user.id, '2020-02')

    expect(february.categories.map((category) => category.carryInCents)).toEqual([
      -10_000,
      10_000,
      10_000,
    ])
    expect(february.categories.map((category) => category.availableCents)).toEqual([
      10_000,
      10_000,
      10_000,
    ])
  })

  it('AC-DEU-02 paga deuda en su categoría y conserva el sobrante ajeno', () => {
    const user = createUser()
    addIncome(user, '2020-02', [150_000, 90_000, 60_000])
    addExpenses(user, '2020-02', [160_000, 80_000, 50_000])
    closeMonth(user.id, '2020-02')

    addIncome(user, '2020-03', [150_000, 90_000, 60_000])
    addExpenses(user, '2020-03', [130_000, 90_000, 60_000])
    const paid = closeMonth(user.id, '2020-03')

    expect(paid.categories.map((category) => category.availableCents)).toEqual([
      10_000,
      10_000,
      10_000,
    ])
    expect(paid.categories.map((category) => category.debtCents)).toEqual([0, 0, 0])
  })

  it('AC-DEU-03 conserva deuda en la misma categoría si no se cubre', () => {
    const user = createUser()
    addIncome(user, '2020-01', [150_000, 90_000, 60_000])
    addExpenses(user, '2020-01', [160_000, 80_000, 50_000])
    closeMonth(user.id, '2020-01')
    addIncome(user, '2020-02', [150_000, 90_000, 60_000])
    addExpenses(user, '2020-02', [150_000, 90_000, 60_000])

    const february = closeMonth(user.id, '2020-02')

    expect(february.categories.map((category) => category.availableCents)).toEqual([
      -10_000,
      10_000,
      10_000,
    ])
    expect(february.categories.map((category) => category.debtCents)).toEqual([
      10_000,
      0,
      0,
    ])

    for (const month of ['2020-03', '2020-04']) {
      addIncome(user, month, [150_000, 90_000, 60_000])
      addExpenses(user, month, [150_000, 90_000, 60_000])
      const closure = closeMonth(user.id, month)
      expect(closure.categories[0]?.debtCents).toBe(10_000)
      expect(closure.categories[0]?.availableCents).toBe(-10_000)
    }
  })

  it('AC-CIE-05 y AC-DEU-04 permiten cierre vacío y arrastran el sobrante', () => {
    const user = createUser()
    addIncome(user, '2020-01', [150_000, 90_000, 60_000])
    closeMonth(user.id, '2020-01')
    expect(closureCount(user.id, '2020-02')).toBe(0)
    closeMonth(user.id, '2020-03')

    const emptyClosure = getMonth(user.id, '2020-03').closure
    expect(emptyClosure?.categories.map((category) => category.availableCents)).toEqual([
      150_000,
      90_000,
      60_000,
    ])
    expect(emptyClosure?.categories.map((category) => category.carryInCents)).toEqual([
      150_000,
      90_000,
      60_000,
    ])

    const months = listMonths(user.id, 3).data
    expect(months.map((month) => month.month)).toEqual([
      toMonthInPanama(),
      '2020-03',
      '2020-01',
    ])
    expect(listMonths(user.id, 2).data).toHaveLength(2)
  })

  it('obtiene el detalle cerrado guardado y aísla cierres por usuario', () => {
    const owner = createUser()
    const other = createUser()
    addIncome(owner, '2020-01', [150_000, 90_000, 60_000])
    const closure = closeMonth(owner.id, '2020-01')

    expect(getMonth(owner.id, '2020-01')).toEqual({
      month: '2020-01',
      status: 'closed',
      canClose: false,
      closure,
    })
    expect(getMonth(other.id, '2020-01')).toMatchObject({
      month: '2020-01',
      status: 'open',
      closure: null,
    })
  })

  it('AC-CIE-06 revierte cierre y balances si falla una inserción', () => {
    const user = createUser()
    const category = user.categories[1]
    if (!category) throw new Error('Debe existir la segunda categoría')
    addIncome(user, '2020-01', [150_000, 90_000, 60_000])
    getSqlite().exec(
      `CREATE TRIGGER reject_month_balance BEFORE INSERT ON month_category_balances
       WHEN NEW.category_id = '${category.id}'
       BEGIN SELECT RAISE(ABORT, 'balance rejected'); END`,
    )

    expect(() => closeMonth(user.id, '2020-01')).toThrow()
    expect(closureCount(user.id, '2020-01')).toBe(0)
    expect(balanceCount(user.id, '2020-01')).toBe(0)
    expect(getMonth(user.id, '2020-01')).toMatchObject({ status: 'open', closure: null })

    getSqlite().exec('DROP TRIGGER reject_month_balance')
  })

  it('AC-MES-04 no cierra automáticamente el mes actual al consultarlo en su último día', () => {
    const user = createUser()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-31T17:00:00.000Z'))

    try {
      addIncome(user, '2026-11', [150_000, 90_000, 60_000])

      const currentMonth = getMonth(user.id, '2026-12')
      const listedCurrentMonth = listMonths(user.id, 12).data.find(
        (month) => month.month === '2026-12',
      )

      expect(currentMonth.status).toBe('open')
      expect(listedCurrentMonth?.status).toBe('open')
      expect(closureCount(user.id, '2026-11')).toBe(0)
      expect(closureCount(user.id, '2026-12')).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('rechaza meses inválidos y futuros', () => {
    const user = createUser()

    expect(() => getMonth(user.id, '2026-2')).toThrow(
      expect.objectContaining({ code: 'BAD_REQUEST' }),
    )
    expect(() => closeMonth(user.id, '2999-01')).toThrow(
      expect.objectContaining({ code: 'FUTURE_MONTH' }),
    )
  })

  it('GET /api/months exige autenticación y usa límite 12 por defecto', async () => {
    expect((await apiRequest('/api/months')).status).toBe(401)

    const user = await registerApiUser()
    const response = await apiRequest('/api/months', { headers: { cookie: user.cookie } })

    expect(response.status).toBe(200)
    expect((response.body as { data: { month: string }[] }).data).toContainEqual(
      expect.objectContaining({ month: toMonthInPanama() }),
    )
    expect((response.body as { data: unknown[] }).data.length).toBeLessThanOrEqual(12)
  })

  it('GET /api/months valida el límite entero entre 1 y 24', async () => {
    const user = await registerApiUser()

    for (const limit of ['0', '25', '-1', '1.5', 'no-numero']) {
      const response = await apiRequest(`/api/months?limit=${limit}`, {
        headers: { cookie: user.cookie },
      })
      expect(response.status).toBe(422)
      expect((response.body as ErrorBody).error.code).toBe('VALIDATION_ERROR')
    }

    const accepted = await apiRequest('/api/months?limit=24', {
      headers: { cookie: user.cookie },
    })
    expect(accepted.status).toBe(200)
  })

  it('GET /api/months/:month valida mes, futuro y aislamiento de cierre ajeno', async () => {
    const anonymous = await apiRequest('/api/months/2020-01')
    expect(anonymous.status).toBe(401)

    const owner = await registerApiUser()
    const other = await registerApiUser()
    const close = await apiRequest('/api/months/2020-01/close', {
      method: 'POST',
      headers: { cookie: owner.cookie },
      body: { confirm: true },
    })
    expect(close.status).toBe(200)

    const malformed = await apiRequest('/api/months/2026-2', {
      headers: { cookie: owner.cookie },
    })
    expect(malformed.status).toBe(400)
    expect((malformed.body as ErrorBody).error.code).toBe('BAD_REQUEST')

    const future = await apiRequest('/api/months/2999-01', {
      headers: { cookie: owner.cookie },
    })
    expect(future.status).toBe(422)
    expect((future.body as ErrorBody).error.code).toBe('FUTURE_MONTH')

    const foreign = await apiRequest('/api/months/2020-01', {
      headers: { cookie: other.cookie },
    })
    expect(foreign.status).toBe(200)
    expect(foreign.body).toMatchObject({
      month: '2020-01',
      status: 'open',
      canClose: true,
      closure: null,
    })
  })

  it('AC-AUTH-03 mantiene la vista mensual propia sin revelar cierres ajenos', async () => {
    const closureOwner = await registerApiUser()
    const movementOwner = await registerApiUser()
    const user = await registerApiUser()

    const closure = await apiRequest('/api/months/2026-08/close', {
      method: 'POST',
      headers: { cookie: closureOwner.cookie },
      body: { confirm: true },
    })
    expect(closure.status).toBe(200)

    const categoryResponse = await apiRequest('/api/categories', {
      headers: { cookie: movementOwner.cookie },
    })
    expect(categoryResponse.status).toBe(200)
    const categoryId = (categoryResponse.body as { data: { id: string }[] }).data[0]?.id
    if (!categoryId) throw new Error('Debe existir una categoría del usuario')

    const income = await apiRequest('/api/incomes', {
      method: 'POST',
      headers: { cookie: movementOwner.cookie },
      body: { amountCents: 100, occurredOn: '2026-09-15' },
    })
    expect(income.status).toBe(201)

    const expense = await apiRequest('/api/expenses', {
      method: 'POST',
      headers: { cookie: movementOwner.cookie },
      body: { categoryId, amountCents: 50, occurredOn: '2026-09-20' },
    })
    expect(expense.status).toBe(201)

    const empty = await apiRequest('/api/months/2026-10', {
      headers: { cookie: user.cookie },
    })
    expect(empty.status).toBe(200)

    for (const month of ['2026-08', '2026-09']) {
      const response = await apiRequest(`/api/months/${month}`, {
        headers: { cookie: user.cookie },
      })

      expect(response.status).toBe(empty.status)
      expect(response.body).toEqual({ ...(empty.body as object), month })
    }
  })

  it('AC-CIE-01 y AC-DEU-01 cierra tres categorías con la fórmula y deuda aislada', async () => {
    const user = await registerApiUser()
    const categories = await getApiCategories(user.cookie)
    expect(categories).toHaveLength(3)

    const income = await apiRequest('/api/incomes', {
      method: 'POST',
      headers: { cookie: user.cookie },
      body: { amountCents: 300_000, occurredOn: '2020-05-15' },
    })
    expect(income.status).toBe(201)

    for (const [index, amountCents] of [160_000, 80_000, 50_000].entries()) {
      const categoryId = categories[index]?.id
      if (!categoryId) throw new Error('Deben existir tres categorías')
      const expense = await apiRequest('/api/expenses', {
        method: 'POST',
        headers: { cookie: user.cookie },
        body: { categoryId, amountCents, occurredOn: '2020-05-20' },
      })
      expect(expense.status).toBe(201)
    }

    const closure = await apiRequest('/api/months/2020-05/close', {
      method: 'POST',
      headers: { cookie: user.cookie },
      body: { confirm: true },
    })

    expect(closure.status).toBe(200)
    expect((closure.body as { categories: { availableCents: number; debtCents: number }[] }).categories.map((category) => category.availableCents)).toEqual([
      -10_000,
      10_000,
      10_000,
    ])
    expect((closure.body as { categories: { debtCents: number }[] }).categories.map((category) => category.debtCents)).toEqual([
      10_000,
      0,
      0,
    ])
    expect((closure.body as { totals: { debtCents: number; surplusCents: number } }).totals).toMatchObject({
      debtCents: 10_000,
      surplusCents: 20_000,
    })
    expect(closureCount(user.userId, '2020-05')).toBe(1)
    expect(balanceCount(user.userId, '2020-05')).toBe(3)
  })

  it('POST /api/months/:month/close exige JSON y confirmación verdadera', async () => {
    const anonymous = await apiRequest('/api/months/2020-01/close', {
      method: 'POST',
      body: { confirm: true },
    })
    expect(anonymous.status).toBe(401)

    const user = await registerApiUser()
    const missing = await apiRequest('/api/months/2020-01/close', {
      method: 'POST',
      headers: { cookie: user.cookie },
    })
    expect(missing.status).toBe(415)
    expect((missing.body as ErrorBody).error.code).toBe('UNSUPPORTED_MEDIA_TYPE')

    for (const body of [{}, { confirm: false }]) {
      const response = await apiRequest('/api/months/2020-01/close', {
        method: 'POST',
        headers: { cookie: user.cookie },
        body,
      })
      expect(response.status).toBe(422)
      expect((response.body as ErrorBody).error.code).toBe('CONFIRMATION_REQUIRED')
    }

    const malformed = await apiRequest('/api/months/2026-2/close', {
      method: 'POST',
      headers: { cookie: user.cookie },
      body: { confirm: true },
    })
    expect(malformed.status).toBe(400)
    expect((malformed.body as ErrorBody).error.code).toBe('BAD_REQUEST')

    const future = await apiRequest('/api/months/2999-01/close', {
      method: 'POST',
      headers: { cookie: user.cookie },
      body: { confirm: true },
    })
    expect(future.status).toBe(422)
    expect((future.body as ErrorBody).error.code).toBe('FUTURE_MONTH')

    const confirmed = await apiRequest('/api/months/2020-01/close', {
      method: 'POST',
      headers: { cookie: user.cookie },
      body: { confirm: true },
    })
    expect(confirmed.status).toBe(200)
    expect((confirmed.body as { status: string }).status).toBe('closed')

    const categories = await getApiCategories(user.cookie)
    const categoryId = categories[0]?.id
    if (!categoryId) throw new Error('Debe existir una categoría del usuario')
    const afterCloseIncome = await apiRequest('/api/incomes', {
      method: 'POST',
      headers: { cookie: user.cookie },
      body: { amountCents: 1, occurredOn: '2020-01-15' },
    })
    expect(afterCloseIncome.status).toBe(409)
    expect((afterCloseIncome.body as ErrorBody).error.code).toBe('MONTH_CLOSED')

    const afterCloseExpense = await apiRequest('/api/expenses', {
      method: 'POST',
      headers: { cookie: user.cookie },
      body: { categoryId, amountCents: 1, occurredOn: '2020-01-15' },
    })
    expect(afterCloseExpense.status).toBe(409)
    expect((afterCloseExpense.body as ErrorBody).error.code).toBe('MONTH_CLOSED')
  })

  it('AC-MES-02 y AC-VAL-01 rechazan fechas futuras y montos inválidos sin guardar movimientos', async () => {
    const user = await registerApiUser()
    const categories = await getApiCategories(user.cookie)
    const categoryId = categories[0]?.id
    if (!categoryId) throw new Error('Debe existir una categoría del usuario')
    const futureDate = toDateInPanama(new Date(Date.now() + 2 * 86_400_000))

    const futureIncome = await apiRequest('/api/incomes', {
      method: 'POST',
      headers: { cookie: user.cookie },
      body: { amountCents: 100, occurredOn: futureDate },
    })
    expect(futureIncome.status).toBe(422)
    expect((futureIncome.body as ErrorBody).error.code).toBe('FUTURE_DATE')

    const futureExpense = await apiRequest('/api/expenses', {
      method: 'POST',
      headers: { cookie: user.cookie },
      body: { categoryId, amountCents: 100, occurredOn: futureDate },
    })
    expect(futureExpense.status).toBe(422)
    expect((futureExpense.body as ErrorBody).error.code).toBe('FUTURE_DATE')

    for (const amountCents of [0, -1, 1.5, 10_000_000_000, '100']) {
      const income = await apiRequest('/api/incomes', {
        method: 'POST',
        headers: { cookie: user.cookie },
        body: { amountCents, occurredOn: '2020-06-15' },
      })
      expect(income.status).toBe(422)
      expect((income.body as ErrorBody).error.code).toBe('VALIDATION_ERROR')

      const expense = await apiRequest('/api/expenses', {
        method: 'POST',
        headers: { cookie: user.cookie },
        body: { categoryId, amountCents, occurredOn: '2020-06-15' },
      })
      expect(expense.status).toBe(422)
      expect((expense.body as ErrorBody).error.code).toBe('VALIDATION_ERROR')
    }

    expect(movementCount('incomes', user.userId)).toBe(0)
    expect(movementCount('expenses', user.userId)).toBe(0)
  })

  it('AC-VAL-03 devuelve 400 BAD_REQUEST para un mes malformado en rutas de meses', async () => {
    const user = await registerApiUser()
    for (const path of ['/api/months/2026-2', '/api/months/2026-2/close']) {
      const response = await apiRequest(path, {
        method: path.endsWith('/close') ? 'POST' : 'GET',
        headers: { cookie: user.cookie },
        ...(path.endsWith('/close') ? { body: { confirm: true } } : {}),
      })
      expect(response.status).toBe(400)
      expect((response.body as ErrorBody).error.code).toBe('BAD_REQUEST')
    }
  })

  it('AC-CIE-03 serializa cierres concurrentes en un único cierre', async () => {
    const user = await registerApiUser()
    const responses = await Promise.all(
      Array.from({ length: 2 }, () =>
        apiRequest('/api/months/2020-04/close', {
          method: 'POST',
          headers: { cookie: user.cookie },
          body: { confirm: true },
        }),
      ),
    )

    expect(responses.map((response) => response.status)).toEqual([200, 200])
    expect(responses[1]?.body).toEqual(responses[0]?.body)
    expect(closureCount(user.userId, '2020-04')).toBe(1)
    expect(balanceCount(user.userId, '2020-04')).toBe(3)
  })
})
