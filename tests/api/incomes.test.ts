import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { previousMonth, toDateInPanama, toMonthInPanama } from '../../shared/domain/dates'
import { closeDatabase, getDb, getSqlite } from '../../server/utils/database'

const directory = mkdtempSync(join(tmpdir(), 'finanzas-incomes-'))
process.env.DATABASE_PATH = join(directory, 'test.db')
process.env.NUXT_JWT_SECRET = 'test-secret-with-at-least-32-characters!!'

migrate(getDb(), {
  migrationsFolder: resolve(process.cwd(), 'server/database/migrations'),
})
closeDatabase()

interface AllocationBody {
  categoryId: string
  categoryName: string
  percentageBp: number
  amountCents: number
}

interface IncomeBody {
  id: string
  amountCents: number
  occurredOn: string
  month: string
  description: string | null
  allocations: AllocationBody[]
  createdAt: string
  updatedAt: string
}

interface IncomesListBody {
  month: string
  data: IncomeBody[]
  totals: { amountCents: number }
}

interface CategoryBody {
  id: string
  name: string
  position: number
  percentageBp: number
}

interface ErrorBody {
  error: {
    code: string
    message: string
    details?: unknown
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

let userSequence = 0

async function createUser(prefix: string) {
  userSequence += 1
  const email = `incomes-${prefix}-${userSequence}@example.com`
  const response = await request('/api/auth/register', {
    method: 'POST',
    body: { email, password: 'secreto123' },
  })
  expect(response.status).toBe(201)
  const body = response.body as { user: { id: string } }
  return {
    userId: body.user.id,
    cookie: sessionCookie(response.setCookie),
  }
}

function postIncome(cookie: string, body: unknown) {
  return request('/api/incomes', {
    method: 'POST',
    headers: { cookie },
    body,
  })
}

function getIncome(cookie: string, id: string) {
  return request(`/api/incomes/${id}`, { headers: { cookie } })
}

function patchIncome(cookie: string, id: string, body: unknown) {
  return request(`/api/incomes/${id}`, {
    method: 'PATCH',
    headers: { cookie },
    body,
  })
}

function deleteIncome(cookie: string, id: string) {
  return request(`/api/incomes/${id}`, {
    method: 'DELETE',
    headers: { cookie },
  })
}

function listIncomes(cookie: string, month?: string) {
  const path = month ? `/api/incomes?month=${encodeURIComponent(month)}` : '/api/incomes'
  return request(path, { headers: { cookie } })
}

function incomeCount(userId: string): number {
  const row = getSqlite()
    .prepare('SELECT COUNT(*) AS count FROM incomes WHERE user_id = ?')
    .get(userId) as { count: number }
  return row.count
}

function allocationRows(incomeId: string) {
  return getSqlite()
    .prepare(
      `SELECT category_id, percentage_bp, amount_cents
       FROM income_allocations
       WHERE income_id = ?
       ORDER BY category_id`,
    )
    .all(incomeId) as {
    category_id: string
    percentage_bp: number
    amount_cents: number
  }[]
}

async function setPercentages(cookie: string, percentageBp: number[]) {
  const current = await request('/api/categories', { headers: { cookie } })
  expect(current.status).toBe(200)
  const categories = (current.body as { data: CategoryBody[] }).data
  const response = await request('/api/categories', {
    method: 'PUT',
    headers: { cookie },
    body: {
      categories: categories.map((category, index) => ({
        id: category.id,
        name: category.name,
        percentageBp: percentageBp[index] ?? 0,
      })),
    },
  })
  expect(response.status).toBe(200)
}

function insertClosure(userId: string, month: string) {
  const now = new Date().toISOString()
  getSqlite()
    .prepare(
      `INSERT INTO month_closures (id, user_id, year_month, closed_at, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(randomUUID(), userId, month, now, now)
}

describe('API de ingresos', async () => {
  afterAll(() => {
    closeDatabase()
    rmSync(directory, { recursive: true, force: true })
  })

  await setup({ server: true, build: true })

  it('AC-INC-01 reparte 300000 con 50/30/20 y guarda las asignaciones', async () => {
    const user = await createUser('inc01')
    const response = await postIncome(user.cookie, {
      amountCents: 300_000,
      occurredOn: '2020-01-15',
      description: '  Salario  ',
    })

    expect(response.status).toBe(201)
    const income = response.body as IncomeBody
    expect(income).toMatchObject({
      amountCents: 300_000,
      occurredOn: '2020-01-15',
      month: '2020-01',
      description: 'Salario',
    })
    expect(income.allocations).toHaveLength(3)
    expect(income.allocations.map((allocation) => allocation.percentageBp)).toEqual([
      5000, 3000, 2000,
    ])
    expect(income.allocations.map((allocation) => allocation.amountCents)).toEqual([
      150_000, 90_000, 60_000,
    ])
    expect(income.allocations.map((allocation) => allocation.categoryName)).toEqual([
      'Necesidades',
      'Gustos',
      'Ahorro',
    ])
    expect(
      income.allocations.reduce((total, allocation) => total + allocation.amountCents, 0),
    ).toBe(300_000)
    expect(allocationRows(income.id)).toHaveLength(3)
  })

  it('AC-INC-02 reparte 10001 centavos con mayor residuo', async () => {
    const user = await createUser('inc02')
    const response = await postIncome(user.cookie, {
      amountCents: 10_001,
      occurredOn: '2020-01-15',
    })

    expect(response.status).toBe(201)
    const income = response.body as IncomeBody
    expect(income.allocations.map((allocation) => allocation.amountCents)).toEqual([
      5001, 3000, 2000,
    ])
    expect(
      income.allocations.reduce((total, allocation) => total + allocation.amountCents, 0),
    ).toBe(10_001)
  })

  it('AC-INC-03 desempata por posición con porcentajes 3333/3333/3334', async () => {
    const user = await createUser('inc03')
    await setPercentages(user.cookie, [3333, 3333, 3334])
    const response = await postIncome(user.cookie, {
      amountCents: 10_001,
      occurredOn: '2020-01-15',
    })

    expect(response.status).toBe(201)
    const income = response.body as IncomeBody
    expect(income.allocations.map((allocation) => allocation.percentageBp)).toEqual([
      3333, 3333, 3334,
    ])
    expect(income.allocations.map((allocation) => allocation.amountCents)).toEqual([
      3333, 3333, 3335,
    ])
    expect(
      income.allocations.reduce((total, allocation) => total + allocation.amountCents, 0),
    ).toBe(10_001)
  })

  it('usa la fecha de hoy en Panamá y filtra por mes', async () => {
    const user = await createUser('default-date')
    const created = await postIncome(user.cookie, { amountCents: 1000 })
    expect(created.status).toBe(201)
    const income = created.body as IncomeBody
    const today = toDateInPanama()
    expect(income.occurredOn).toBe(today)
    expect(income.month).toBe(toMonthInPanama())

    const current = await listIncomes(user.cookie)
    expect(current.status).toBe(200)
    const currentBody = current.body as IncomesListBody
    expect(currentBody.month).toBe(toMonthInPanama())
    expect(currentBody.data.map((item) => item.id)).toContain(income.id)
    expect(currentBody.totals.amountCents).toBe(1000)

    const empty = await listIncomes(user.cookie, '1999-01')
    expect(empty.status).toBe(200)
    expect((empty.body as IncomesListBody).data).toEqual([])
    expect((empty.body as IncomesListBody).totals.amountCents).toBe(0)

    const invalidFormat = await listIncomes(user.cookie, '2026-2')
    expect(invalidFormat.status).toBe(400)
    expect((invalidFormat.body as ErrorBody).error.code).toBe('BAD_REQUEST')

    const invalidMonth = await listIncomes(user.cookie, '2026-13')
    expect(invalidMonth.status).toBe(400)
    expect((invalidMonth.body as ErrorBody).error.code).toBe('BAD_REQUEST')
  })

  it('AC-INC-04 y AC-MES-02 rechazan fecha futura, inválida y mes cerrado', async () => {
    const user = await createUser('dates')
    const future = toDateInPanama(new Date(Date.now() + 86_400_000))
    const futureResponse = await postIncome(user.cookie, {
      amountCents: 5000,
      occurredOn: future,
    })
    expect(futureResponse.status).toBe(422)
    expect((futureResponse.body as ErrorBody).error.code).toBe('FUTURE_DATE')

    const closedMonth = previousMonth(toMonthInPanama())
    insertClosure(user.userId, closedMonth)
    const closedResponse = await postIncome(user.cookie, {
      amountCents: 5000,
      occurredOn: `${closedMonth}-10`,
    })
    expect(closedResponse.status).toBe(409)
    expect((closedResponse.body as ErrorBody).error.code).toBe('MONTH_CLOSED')

    const invalidDate = await postIncome(user.cookie, {
      amountCents: 5000,
      occurredOn: '2026-02-30',
    })
    expect(invalidDate.status).toBe(422)
    expect((invalidDate.body as ErrorBody).error.code).toBe('VALIDATION_ERROR')
    expect(incomeCount(user.userId)).toBe(0)
  })

  it('AC-VAL-01 y AC-VAL-02 rechazan montos y textos inválidos sin escribir', async () => {
    const user = await createUser('validation')
    const invalidAmounts: unknown[] = [0, -1, 1.5, 10_000_000_000, '1000']
    for (const amountCents of invalidAmounts) {
      const response = await postIncome(user.cookie, {
        amountCents,
        occurredOn: '2020-01-15',
      })
      expect(response.status).toBe(422)
      expect((response.body as ErrorBody).error.code).toBe('VALIDATION_ERROR')
    }

    const longDescription = await postIncome(user.cookie, {
      amountCents: 1000,
      occurredOn: '2020-01-15',
      description: 'x'.repeat(161),
    })
    expect(longDescription.status).toBe(422)

    const blankDescription = await postIncome(user.cookie, {
      amountCents: 1000,
      occurredOn: '2020-01-15',
      description: '   ',
    })
    expect(blankDescription.status).toBe(422)

    const wrongType = await request('/api/incomes', {
      method: 'POST',
      headers: { cookie: user.cookie, 'content-type': 'text/plain' },
      body: JSON.stringify({ amountCents: 1000 }),
    })
    expect(wrongType.status).toBe(415)

    const malformed = await request('/api/incomes', {
      method: 'POST',
      headers: { cookie: user.cookie, 'content-type': 'application/json' },
      body: '{',
    })
    expect(malformed.status).toBe(400)
    expect((malformed.body as ErrorBody).error.code).toBe('BAD_REQUEST')
    expect(incomeCount(user.userId)).toBe(0)
  })

  it('AC-INC-05 recalcula con porcentajes guardados y mueve de mes conservando asignaciones', async () => {
    const user = await createUser('edit')
    const createdResponse = await postIncome(user.cookie, {
      amountCents: 300_000,
      occurredOn: '2020-01-15',
    })
    expect(createdResponse.status).toBe(201)
    const created = createdResponse.body as IncomeBody

    await setPercentages(user.cookie, [4000, 4000, 2000])

    const editedResponse = await patchIncome(user.cookie, created.id, { amountCents: 200_000 })
    expect(editedResponse.status).toBe(200)
    const edited = editedResponse.body as IncomeBody
    expect(edited.amountCents).toBe(200_000)
    expect(edited.allocations.map((allocation) => allocation.percentageBp)).toEqual([
      5000, 3000, 2000,
    ])
    expect(edited.allocations.map((allocation) => allocation.amountCents)).toEqual([
      100_000, 60_000, 40_000,
    ])
    expect(allocationRows(created.id).reduce((total, row) => total + row.amount_cents, 0)).toBe(
      200_000,
    )

    const movedResponse = await patchIncome(user.cookie, created.id, {
      occurredOn: '2020-02-10',
    })
    expect(movedResponse.status).toBe(200)
    const moved = movedResponse.body as IncomeBody
    expect(moved.month).toBe('2020-02')
    expect(moved.occurredOn).toBe('2020-02-10')
    expect(moved.allocations.map((allocation) => allocation.amountCents)).toEqual([
      100_000, 60_000, 40_000,
    ])

    const january = await listIncomes(user.cookie, '2020-01')
    expect((january.body as IncomesListBody).data).toEqual([])
    const february = await listIncomes(user.cookie, '2020-02')
    expect((february.body as IncomesListBody).totals.amountCents).toBe(200_000)

    const newIncomeResponse = await postIncome(user.cookie, {
      amountCents: 300_000,
      occurredOn: '2020-03-05',
    })
    expect(newIncomeResponse.status).toBe(201)
    const newIncome = newIncomeResponse.body as IncomeBody
    expect(newIncome.allocations.map((allocation) => allocation.percentageBp)).toEqual([
      4000, 4000, 2000,
    ])
    expect(newIncome.allocations.map((allocation) => allocation.amountCents)).toEqual([
      120_000, 120_000, 60_000,
    ])
  })

  it('AC-INC-06 elimina ingreso y asignaciones en mes abierto', async () => {
    const user = await createUser('delete')
    const createdResponse = await postIncome(user.cookie, {
      amountCents: 50_000,
      occurredOn: '2020-01-10',
    })
    const created = createdResponse.body as IncomeBody

    const removed = await deleteIncome(user.cookie, created.id)
    expect(removed.status).toBe(204)
    expect(removed.body).toBeNull()

    const missing = await getIncome(user.cookie, created.id)
    expect(missing.status).toBe(404)
    expect(allocationRows(created.id)).toHaveLength(0)

    const list = await listIncomes(user.cookie, '2020-01')
    expect((list.body as IncomesListBody).data).toEqual([])
    expect((list.body as IncomesListBody).totals.amountCents).toBe(0)
  })

  it('rechaza editar, eliminar o mover ingresos hacia un mes cerrado', async () => {
    const user = await createUser('closed')
    const closedResponse = await postIncome(user.cookie, {
      amountCents: 100_000,
      occurredOn: '2020-02-10',
    })
    const closedIncome = closedResponse.body as IncomeBody
    insertClosure(user.userId, '2020-02')

    const patchClosed = await patchIncome(user.cookie, closedIncome.id, { amountCents: 200_000 })
    expect(patchClosed.status).toBe(409)
    expect((patchClosed.body as ErrorBody).error.code).toBe('MONTH_CLOSED')

    const deleteClosed = await deleteIncome(user.cookie, closedIncome.id)
    expect(deleteClosed.status).toBe(409)
    expect((deleteClosed.body as ErrorBody).error.code).toBe('MONTH_CLOSED')

    const stillThere = await getIncome(user.cookie, closedIncome.id)
    expect(stillThere.status).toBe(200)
    expect((stillThere.body as IncomeBody).amountCents).toBe(100_000)
    expect(allocationRows(closedIncome.id)).toHaveLength(3)

    const openResponse = await postIncome(user.cookie, {
      amountCents: 10_000,
      occurredOn: '2020-03-10',
    })
    const openIncome = openResponse.body as IncomeBody
    const moveClosed = await patchIncome(user.cookie, openIncome.id, {
      occurredOn: '2020-02-15',
    })
    expect(moveClosed.status).toBe(409)
    expect((moveClosed.body as ErrorBody).error.code).toBe('MONTH_CLOSED')

    const stillOpen = await getIncome(user.cookie, openIncome.id)
    expect((stillOpen.body as IncomeBody).month).toBe('2020-03')
  })

  it('AC-INC-07 suma varios ingresos del mismo mes por separado', async () => {
    const user = await createUser('multiple')
    const first = await postIncome(user.cookie, {
      amountCents: 100_000,
      occurredOn: '2020-04-10',
    })
    const second = await postIncome(user.cookie, {
      amountCents: 50_000,
      occurredOn: '2020-04-20',
    })
    expect(first.status).toBe(201)
    expect(second.status).toBe(201)

    const firstBody = first.body as IncomeBody
    const secondBody = second.body as IncomeBody
    expect(firstBody.allocations.map((allocation) => allocation.amountCents)).toEqual([
      50_000, 30_000, 20_000,
    ])
    expect(secondBody.allocations.map((allocation) => allocation.amountCents)).toEqual([
      25_000, 15_000, 10_000,
    ])

    const list = await listIncomes(user.cookie, '2020-04')
    expect(list.status).toBe(200)
    const body = list.body as IncomesListBody
    expect(body.data).toHaveLength(2)
    expect(body.totals.amountCents).toBe(150_000)

    const categoryTotals = new Map<string, number>()
    for (const income of body.data) {
      for (const allocation of income.allocations) {
        categoryTotals.set(
          allocation.categoryName,
          (categoryTotals.get(allocation.categoryName) ?? 0) + allocation.amountCents,
        )
      }
    }
    expect([...categoryTotals.values()]).toEqual([75_000, 45_000, 30_000])
  })

  it('AC-AUTH-03 y AC-VAL-03 aíslan recursos ajenos y validan UUID en la ruta', async () => {
    const owner = await createUser('owner')
    const other = await createUser('other')
    const createdResponse = await postIncome(owner.cookie, {
      amountCents: 50_000,
      occurredOn: '2020-05-10',
    })
    const created = createdResponse.body as IncomeBody

    const anonymousList = await request('/api/incomes')
    expect(anonymousList.status).toBe(401)
    expect((anonymousList.body as ErrorBody).error.code).toBe('UNAUTHENTICATED')

    const anonymousCreate = await request('/api/incomes', {
      method: 'POST',
      body: { amountCents: 1000 },
    })
    expect(anonymousCreate.status).toBe(401)

    const otherList = await listIncomes(other.cookie)
    expect(otherList.status).toBe(200)
    expect((otherList.body as IncomesListBody).data).toEqual([])

    const foreignGet = await getIncome(other.cookie, created.id)
    expect(foreignGet.status).toBe(404)
    expect((foreignGet.body as ErrorBody).error.code).toBe('NOT_FOUND')

    const foreignPatch = await patchIncome(other.cookie, created.id, { amountCents: 1 })
    expect(foreignPatch.status).toBe(404)

    const foreignDelete = await deleteIncome(other.cookie, created.id)
    expect(foreignDelete.status).toBe(404)

    const ownerGet = await getIncome(owner.cookie, created.id)
    expect(ownerGet.status).toBe(200)
    expect((ownerGet.body as IncomeBody).amountCents).toBe(50_000)

    const malformedGet = await getIncome(owner.cookie, 'no-es-uuid')
    expect(malformedGet.status).toBe(400)
    expect((malformedGet.body as ErrorBody).error.code).toBe('BAD_REQUEST')

    const malformedPatch = await patchIncome(owner.cookie, 'no-es-uuid', { amountCents: 1000 })
    expect(malformedPatch.status).toBe(400)

    const malformedDelete = await deleteIncome(owner.cookie, 'no-es-uuid')
    expect(malformedDelete.status).toBe(400)
  })
})
