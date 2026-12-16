import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { closeDatabase, getDb } from '../../server/utils/database'

const directory = mkdtempSync(join(tmpdir(), 'finanzas-dashboard-'))
process.env.DATABASE_PATH = join(directory, 'test.db')
process.env.NUXT_JWT_SECRET = 'test-secret-with-at-least-32-characters!!'

migrate(getDb(), { migrationsFolder: resolve(process.cwd(), 'server/database/migrations') })
closeDatabase()

let sequence = 0

async function request(path: string, options: { method?: string; body?: unknown; cookie?: string } = {}) {
  const headers: Record<string, string> = {}
  let body: BodyInit | undefined
  if (options.cookie) headers.cookie = options.cookie
  if (options.body !== undefined) {
    body = JSON.stringify(options.body)
    headers['content-type'] = 'application/json'
  }
  const method = options.method ?? 'GET'
  const response = await fetch(path, {
    method,
    headers,
    ...(method === 'GET' || method === 'HEAD' ? {} : { body }),
  })
  const contentType = response.headers.get('content-type') ?? ''
  const data = response.status === 204
    ? null
    : contentType.includes('application/json')
      ? await response.json()
      : await response.text()
  return { status: response.status, body: data, cookie: response.headers.get('set-cookie')?.split(';')[0] ?? '' }
}

async function register(prefix: string) {
  sequence += 1
  const response = await request('/api/auth/register', {
    method: 'POST',
    body: { email: `${prefix}-${sequence}@example.com`, password: 'secreto123' },
  })
  expect(response.status).toBe(201)
  return { cookie: response.cookie, userId: (response.body as { user: { id: string } }).user.id }
}

async function categories(cookie: string) {
  const response = await request('/api/categories', { cookie })
  expect(response.status).toBe(200)
  return (response.body as { data: { id: string; name: string; percentageBp: number; position: number }[] }).data
}

describe('API dashboard', async () => {
  afterAll(() => {
    closeDatabase()
    rmSync(directory, { recursive: true, force: true })
  })

  await setup({ server: true, build: true })

  it('AC-DASH-01 y AC-GAS-02 muestran disponible negativo y totales separados', async () => {
    const user = await register('dashboard')
    const cats = await categories(user.cookie)

    const income = await request('/api/incomes', {
      method: 'POST',
      cookie: user.cookie,
      body: { amountCents: 300_000, occurredOn: '2020-01-15' },
    })
    expect(income.status).toBe(201)

    const expense = await request('/api/expenses', {
      method: 'POST',
      cookie: user.cookie,
      body: { categoryId: cats[0]!.id, amountCents: 160_000, occurredOn: '2020-01-20' },
    })
    expect(expense.status).toBe(201)

    const dashboard = await request('/api/dashboard?month=2020-01', { cookie: user.cookie })
    expect(dashboard.status).toBe(200)
    const body = dashboard.body as {
      status: string
      categories: { assignedCents: number; spentCents: number; availableCents: number; debtCents: number }[]
      totals: { assignedCents: number; spentCents: number; availableCents: number; debtCents: number; surplusCents: number }
    }
    expect(body.status).toBe('open')
    expect(body.categories.map((item) => item.assignedCents)).toEqual([150_000, 90_000, 60_000])
    expect(body.categories.map((item) => item.spentCents)).toEqual([160_000, 0, 0])
    expect(body.categories.map((item) => item.availableCents)).toEqual([-10_000, 90_000, 60_000])
    expect(body.categories.map((item) => item.debtCents)).toEqual([10_000, 0, 0])
    expect(body.totals).toEqual({
      carryInCents: 0,
      assignedCents: 300_000,
      spentCents: 160_000,
      availableCents: 140_000,
      debtCents: 10_000,
      surplusCents: 150_000,
    })
  })

  it('AC-DASH-05 usa el último cierre como arrastre del mes siguiente', async () => {
    const user = await register('carry')
    const cats = await categories(user.cookie)

    await request('/api/incomes', {
      method: 'POST', cookie: user.cookie,
      body: { amountCents: 300_000, occurredOn: '2020-02-01' },
    })
    await request('/api/expenses', {
      method: 'POST', cookie: user.cookie,
      body: { categoryId: cats[0]!.id, amountCents: 160_000, occurredOn: '2020-02-05' },
    })
    await request('/api/expenses', {
      method: 'POST', cookie: user.cookie,
      body: { categoryId: cats[1]!.id, amountCents: 80_000, occurredOn: '2020-02-06' },
    })
    await request('/api/expenses', {
      method: 'POST', cookie: user.cookie,
      body: { categoryId: cats[2]!.id, amountCents: 50_000, occurredOn: '2020-02-07' },
    })

    const closed = await request('/api/months/2020-02/close', {
      method: 'POST', cookie: user.cookie, body: { confirm: true },
    })
    expect(closed.status).toBe(200)

    const february = await request('/api/dashboard?month=2020-02', { cookie: user.cookie })
    expect(february.status).toBe(200)
    const februaryBody = february.body as {
      status: string
      categories: { carryInCents: number; assignedCents: number; spentCents: number; availableCents: number; debtCents: number }[]
    }
    expect(februaryBody.status).toBe('closed')
    expect(februaryBody.categories.map((item) => item.carryInCents)).toEqual([0, 0, 0])
    expect(februaryBody.categories.map((item) => item.assignedCents)).toEqual([150_000, 90_000, 60_000])
    expect(februaryBody.categories.map((item) => item.spentCents)).toEqual([160_000, 80_000, 50_000])
    expect(februaryBody.categories.map((item) => item.availableCents)).toEqual([-10_000, 10_000, 10_000])
    expect(februaryBody.categories.map((item) => item.debtCents)).toEqual([10_000, 0, 0])

    await request('/api/incomes', {
      method: 'POST', cookie: user.cookie,
      body: { amountCents: 300_000, occurredOn: '2020-03-01' },
    })

    const march = await request('/api/dashboard?month=2020-03', { cookie: user.cookie })
    expect(march.status).toBe(200)
    const marchBody = march.body as { categories: { carryInCents: number; availableCents: number }[] }
    expect(marchBody.categories.map((item) => item.carryInCents)).toEqual([-10_000, 10_000, 10_000])
    expect(marchBody.categories.map((item) => item.availableCents)).toEqual([140_000, 100_000, 70_000])
  })

  it('AC-DASH-06 bloquea meses posteriores con meses anteriores pendientes', async () => {
    const user = await register('pending')
    const cats = await categories(user.cookie)

    await request('/api/incomes', {
      method: 'POST', cookie: user.cookie,
      body: { amountCents: 100_000, occurredOn: '2020-04-01' },
    })
    await request('/api/expenses', {
      method: 'POST', cookie: user.cookie,
      body: { categoryId: cats[1]!.id, amountCents: 10_000, occurredOn: '2020-04-02' },
    })

    const response = await request('/api/dashboard?month=2020-05', { cookie: user.cookie })
    expect(response.status).toBe(409)
    expect((response.body as { error: { code: string } }).error.code).toBe('MONTH_STATE_CONFLICT')
  })

  it('AC-AUTH-03 aísla el dashboard de movimientos y cierres ajenos', async () => {
    const first = await register('isolation-a')
    const second = await register('isolation-b')

    await request('/api/incomes', {
      method: 'POST', cookie: first.cookie,
      body: { amountCents: 400_000, occurredOn: '2020-06-01' },
    })
    await request('/api/incomes', {
      method: 'POST', cookie: second.cookie,
      body: { amountCents: 100_000, occurredOn: '2020-06-01' },
    })

    const firstDashboard = await request('/api/dashboard?month=2020-06', { cookie: first.cookie })
    const secondDashboard = await request('/api/dashboard?month=2020-06', { cookie: second.cookie })

    expect(firstDashboard.status).toBe(200)
    expect(secondDashboard.status).toBe(200)
    expect((firstDashboard.body as { totals: { assignedCents: number } }).totals.assignedCents).toBe(400_000)
    expect((secondDashboard.body as { totals: { assignedCents: number } }).totals.assignedCents).toBe(100_000)
  })

  it('rechaza mes futuro y mes malformado', async () => {
    const user = await register('validation')

    const malformed = await request('/api/dashboard?month=2020-2', { cookie: user.cookie })
    expect(malformed.status).toBe(400)

    const duplicated = await request('/api/dashboard?month=2020-01&month=2020-02', { cookie: user.cookie })
    expect(duplicated.status).toBe(400)

    const future = await request('/api/dashboard?month=2999-01', { cookie: user.cookie })
    expect(future.status).toBe(422)
    expect((future.body as { error: { code: string } }).error.code).toBe('FUTURE_MONTH')

    const anonymous = await request('/api/dashboard?month=2020-01')
    expect(anonymous.status).toBe(401)
  })
})
