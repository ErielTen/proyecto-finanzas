import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { toDateInPanama, toMonthInPanama } from '../../shared/domain/dates'
import { closeDatabase, getDb, getSqlite } from '../../server/utils/database'

const directory = mkdtempSync(join(tmpdir(), 'finanzas-expenses-'))
process.env.DATABASE_PATH = join(directory, 'test.db')
process.env.NUXT_JWT_SECRET = 'test-secret-with-at-least-32-characters!!'

migrate(getDb(), {
  migrationsFolder: resolve(process.cwd(), 'server/database/migrations'),
})
closeDatabase()

interface CategoryBody {
  id: string
  name: string
  position: number
  percentageBp: number
}

interface ExpenseBody {
  id: string
  categoryId: string
  categoryName: string
  amountCents: number
  occurredOn: string
  month: string
  description: string | null
  createdAt: string
  updatedAt: string
}

interface ExpensesListBody {
  month: string
  data: ExpenseBody[]
  totals: { amountCents: number }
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
  const email = `expenses-${prefix}-${userSequence}@example.com`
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

async function getCategories(cookie: string): Promise<CategoryBody[]> {
  const response = await request('/api/categories', { headers: { cookie } })
  expect(response.status).toBe(200)
  return (response.body as { data: CategoryBody[] }).data
}

function postExpense(cookie: string, body: unknown) {
  return request('/api/expenses', {
    method: 'POST',
    headers: { cookie },
    body,
  })
}

function getExpense(cookie: string, id: string) {
  return request(`/api/expenses/${id}`, { headers: { cookie } })
}

function patchExpense(cookie: string, id: string, body: unknown) {
  return request(`/api/expenses/${id}`, {
    method: 'PATCH',
    headers: { cookie },
    body,
  })
}

function deleteExpense(cookie: string, id: string) {
  return request(`/api/expenses/${id}`, {
    method: 'DELETE',
    headers: { cookie },
  })
}

function listExpenses(cookie: string, month?: string) {
  const path = month ? `/api/expenses?month=${encodeURIComponent(month)}` : '/api/expenses'
  return request(path, { headers: { cookie } })
}

function expenseCount(userId: string): number {
  const row = getSqlite()
    .prepare('SELECT COUNT(*) AS count FROM expenses WHERE user_id = ?')
    .get(userId) as { count: number }
  return row.count
}

function expenseRows(userId: string) {
  return getSqlite()
    .prepare(
      `SELECT id, category_id, amount_cents, occurred_on, year_month, description
       FROM expenses
       WHERE user_id = ?
       ORDER BY occurred_on`,
    )
    .all(userId) as {
    id: string
    category_id: string
    amount_cents: number
    occurred_on: string
    year_month: string
    description: string | null
  }[]
}

function spentByCategory(expenses: ExpenseBody[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const expense of expenses) {
    totals.set(
      expense.categoryId,
      (totals.get(expense.categoryId) ?? 0) + expense.amountCents,
    )
  }
  return totals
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

describe('API de gastos', async () => {
  afterAll(() => {
    closeDatabase()
    rmSync(directory, { recursive: true, force: true })
  })

  await setup({ server: true, build: true })

  it('AC-GAS-01 registra un gasto de 160000 centavos en la categoría 1', async () => {
    const user = await createUser('gas01')
    const categories = await getCategories(user.cookie)
    expect(categories).toHaveLength(3)
    const [first] = categories
    if (!first) {
      throw new Error('El usuario debe tener categorías')
    }

    const response = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 160_000,
      occurredOn: '2020-01-15',
      description: '  Alquiler  ',
    })

    expect(response.status).toBe(201)
    const expense = response.body as ExpenseBody
    expect(expense).toMatchObject({
      categoryId: first.id,
      categoryName: first.name,
      amountCents: 160_000,
      occurredOn: '2020-01-15',
      month: '2020-01',
      description: 'Alquiler',
    })
    expect(typeof expense.id).toBe('string')
    expect(Number.isNaN(Date.parse(expense.createdAt))).toBe(false)
    expect(Number.isNaN(Date.parse(expense.updatedAt))).toBe(false)

    const list = await listExpenses(user.cookie, '2020-01')
    expect(list.status).toBe(200)
    const body = list.body as ExpensesListBody
    expect(body.month).toBe('2020-01')
    expect(body.data).toHaveLength(1)
    expect(body.data[0]?.id).toBe(expense.id)
    expect(body.totals.amountCents).toBe(160_000)

    const rows = expenseRows(user.userId)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      id: expense.id,
      category_id: first.id,
      amount_cents: 160_000,
      occurred_on: '2020-01-15',
      year_month: '2020-01',
      description: 'Alquiler',
    })
  })

  it('AC-GAS-02 permite sobregirar una categoría sin bloquear el gasto', async () => {
    const user = await createUser('gas02')
    const categories = await getCategories(user.cookie)
    const [first, second, third] = categories
    if (!first || !second || !third) {
      throw new Error('El usuario debe tener tres categorías')
    }

    const income = await request('/api/incomes', {
      method: 'POST',
      headers: { cookie: user.cookie },
      body: { amountCents: 300_000, occurredOn: '2020-02-01' },
    })
    expect(income.status).toBe(201)

    const response = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 160_000,
      occurredOn: '2020-02-05',
    })
    expect(response.status).toBe(201)
    const expense = response.body as ExpenseBody
    expect(expense.amountCents).toBe(160_000)
    expect(expense.categoryId).toBe(first.id)

    const list = await listExpenses(user.cookie, '2020-02')
    expect(list.status).toBe(200)
    const body = list.body as ExpensesListBody
    expect(body.totals.amountCents).toBe(160_000)
    const spent = spentByCategory(body.data)
    expect(spent.get(first.id)).toBe(160_000)
    expect(spent.get(second.id)).toBeUndefined()
    expect(spent.get(third.id)).toBeUndefined()

    const assigned = 150_000
    expect(assigned - (spent.get(first.id) ?? 0)).toBe(-10_000)
  })

  it('AC-GAS-03 descuenta solo de la categoría indicada', async () => {
    const user = await createUser('gas03')
    const categories = await getCategories(user.cookie)
    const [first, second, third] = categories
    if (!first || !second || !third) {
      throw new Error('El usuario debe tener tres categorías')
    }

    const firstExpense = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 100_000,
      occurredOn: '2020-03-05',
    })
    const secondExpense = await postExpense(user.cookie, {
      categoryId: second.id,
      amountCents: 25_000,
      occurredOn: '2020-03-06',
    })
    expect(firstExpense.status).toBe(201)
    expect(secondExpense.status).toBe(201)

    const list = await listExpenses(user.cookie, '2020-03')
    expect(list.status).toBe(200)
    const body = list.body as ExpensesListBody
    expect(body.data).toHaveLength(2)
    expect(body.totals.amountCents).toBe(125_000)

    const spent = spentByCategory(body.data)
    expect(spent.get(first.id)).toBe(100_000)
    expect(spent.get(second.id)).toBe(25_000)
    expect(spent.get(third.id)).toBeUndefined()
  })

  it('AC-GAS-04 edita monto, categoría, fecha y descripción con cambio de mes', async () => {
    const user = await createUser('gas04')
    const categories = await getCategories(user.cookie)
    const [first, second, third] = categories
    if (!first || !second || !third) {
      throw new Error('El usuario debe tener tres categorías')
    }

    const createdResponse = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 10_000,
      occurredOn: '2020-04-10',
      description: 'Original',
    })
    expect(createdResponse.status).toBe(201)
    const created = createdResponse.body as ExpenseBody

    const movedResponse = await patchExpense(user.cookie, created.id, {
      categoryId: second.id,
    })
    expect(movedResponse.status).toBe(200)
    const moved = movedResponse.body as ExpenseBody
    expect(moved.categoryId).toBe(second.id)
    expect(moved.categoryName).toBe(second.name)
    expect(moved.amountCents).toBe(10_000)

    const aprilAfterMove = await listExpenses(user.cookie, '2020-04')
    const aprilBody = aprilAfterMove.body as ExpensesListBody
    const aprilSpent = spentByCategory(aprilBody.data)
    expect(aprilSpent.get(first.id)).toBeUndefined()
    expect(aprilSpent.get(second.id)).toBe(10_000)
    expect(aprilSpent.get(third.id)).toBeUndefined()

    const editedResponse = await patchExpense(user.cookie, created.id, {
      amountCents: 15_000,
      occurredOn: '2020-05-05',
      description: '  Actualizado  ',
    })
    expect(editedResponse.status).toBe(200)
    const edited = editedResponse.body as ExpenseBody
    expect(edited).toMatchObject({
      categoryId: second.id,
      amountCents: 15_000,
      occurredOn: '2020-05-05',
      month: '2020-05',
      description: 'Actualizado',
    })

    const april = await listExpenses(user.cookie, '2020-04')
    expect((april.body as ExpensesListBody).data).toEqual([])
    const may = await listExpenses(user.cookie, '2020-05')
    const mayBody = may.body as ExpensesListBody
    expect(mayBody.data).toHaveLength(1)
    expect(mayBody.totals.amountCents).toBe(15_000)
    expect(spentByCategory(mayBody.data).get(second.id)).toBe(15_000)

    const clearedResponse = await patchExpense(user.cookie, created.id, {
      description: null,
    })
    expect(clearedResponse.status).toBe(200)
    expect((clearedResponse.body as ExpenseBody).description).toBeNull()

    const future = toDateInPanama(new Date(Date.now() + 86_400_000))
    const futurePatch = await patchExpense(user.cookie, created.id, { occurredOn: future })
    expect(futurePatch.status).toBe(422)
    expect((futurePatch.body as ErrorBody).error.code).toBe('FUTURE_DATE')

    const unchanged = await getExpense(user.cookie, created.id)
    expect(unchanged.status).toBe(200)
    const unchangedBody = unchanged.body as ExpenseBody
    expect(unchangedBody.occurredOn).toBe('2020-05-05')
    expect(unchangedBody.amountCents).toBe(15_000)
    expect(unchangedBody.categoryId).toBe(second.id)
  })

  it('AC-GAS-05 bloquea crear, editar, mover y eliminar gastos en meses cerrados', async () => {
    const user = await createUser('gas05')
    const categories = await getCategories(user.cookie)
    const [first, second] = categories
    if (!first || !second) {
      throw new Error('El usuario debe tener categorías')
    }

    const closedResponse = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 20_000,
      occurredOn: '2020-06-10',
      description: 'Cerrado',
    })
    expect(closedResponse.status).toBe(201)
    const closedExpense = closedResponse.body as ExpenseBody

    const openResponse = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 30_000,
      occurredOn: '2020-07-10',
    })
    expect(openResponse.status).toBe(201)
    const openExpense = openResponse.body as ExpenseBody

    insertClosure(user.userId, '2020-06')

    const createInClosed = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 1000,
      occurredOn: '2020-06-15',
    })
    expect(createInClosed.status).toBe(409)
    expect((createInClosed.body as ErrorBody).error.code).toBe('MONTH_CLOSED')

    const patchInClosed = await patchExpense(user.cookie, closedExpense.id, {
      amountCents: 99_000,
      categoryId: second.id,
    })
    expect(patchInClosed.status).toBe(409)
    expect((patchInClosed.body as ErrorBody).error.code).toBe('MONTH_CLOSED')

    const deleteInClosed = await deleteExpense(user.cookie, closedExpense.id)
    expect(deleteInClosed.status).toBe(409)
    expect((deleteInClosed.body as ErrorBody).error.code).toBe('MONTH_CLOSED')

    const moveToClosed = await patchExpense(user.cookie, openExpense.id, {
      occurredOn: '2020-06-20',
    })
    expect(moveToClosed.status).toBe(409)
    expect((moveToClosed.body as ErrorBody).error.code).toBe('MONTH_CLOSED')

    const storedClosed = await getExpense(user.cookie, closedExpense.id)
    expect(storedClosed.status).toBe(200)
    expect(storedClosed.body as ExpenseBody).toMatchObject({
      amountCents: 20_000,
      categoryId: first.id,
      occurredOn: '2020-06-10',
      month: '2020-06',
      description: 'Cerrado',
    })

    const storedOpen = await getExpense(user.cookie, openExpense.id)
    expect(storedOpen.status).toBe(200)
    expect((storedOpen.body as ExpenseBody).occurredOn).toBe('2020-07-10')

    const june = await listExpenses(user.cookie, '2020-06')
    expect((june.body as ExpensesListBody).data).toHaveLength(1)
    expect(expenseCount(user.userId)).toBe(2)
  })

  it('AC-MES-02 rechaza fecha futura, inválida y usa por defecto hoy en Panamá', async () => {
    const user = await createUser('dates')
    const categories = await getCategories(user.cookie)
    const [first] = categories
    if (!first) {
      throw new Error('El usuario debe tener categorías')
    }

    const future = toDateInPanama(new Date(Date.now() + 86_400_000))
    const futureResponse = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 5000,
      occurredOn: future,
    })
    expect(futureResponse.status).toBe(422)
    expect((futureResponse.body as ErrorBody).error.code).toBe('FUTURE_DATE')

    const invalidDate = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 5000,
      occurredOn: '2026-02-30',
    })
    expect(invalidDate.status).toBe(422)
    expect((invalidDate.body as ErrorBody).error.code).toBe('VALIDATION_ERROR')
    expect(expenseCount(user.userId)).toBe(0)

    const defaultDateResponse = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 1000,
    })
    expect(defaultDateResponse.status).toBe(201)
    const defaultExpense = defaultDateResponse.body as ExpenseBody
    expect(defaultExpense.occurredOn).toBe(toDateInPanama())
    expect(defaultExpense.month).toBe(toMonthInPanama())

    const current = await listExpenses(user.cookie)
    expect(current.status).toBe(200)
    const currentBody = current.body as ExpensesListBody
    expect(currentBody.month).toBe(toMonthInPanama())
    expect(currentBody.data.map((item) => item.id)).toContain(defaultExpense.id)
    expect(currentBody.totals.amountCents).toBe(1000)

    const empty = await listExpenses(user.cookie, '1999-01')
    expect(empty.status).toBe(200)
    expect((empty.body as ExpensesListBody).data).toEqual([])
    expect((empty.body as ExpensesListBody).totals.amountCents).toBe(0)

    const invalidFormat = await listExpenses(user.cookie, '2026-2')
    expect(invalidFormat.status).toBe(400)
    expect((invalidFormat.body as ErrorBody).error.code).toBe('BAD_REQUEST')

    const invalidMonth = await listExpenses(user.cookie, '2026-13')
    expect(invalidMonth.status).toBe(400)
    expect((invalidMonth.body as ErrorBody).error.code).toBe('BAD_REQUEST')
  })

  it('AC-VAL-01, AC-VAL-02 y categoría validan entradas y contenido JSON', async () => {
    const user = await createUser('validation')
    const categories = await getCategories(user.cookie)
    const [first] = categories
    if (!first) {
      throw new Error('El usuario debe tener categorías')
    }

    const invalidAmounts: unknown[] = [0, -1, 1.5, 10_000_000_000, '1000']
    for (const amountCents of invalidAmounts) {
      const response = await postExpense(user.cookie, {
        categoryId: first.id,
        amountCents,
        occurredOn: '2020-08-15',
      })
      expect(response.status).toBe(422)
      expect((response.body as ErrorBody).error.code).toBe('VALIDATION_ERROR')
    }

    const missingCategory = await postExpense(user.cookie, {
      amountCents: 1000,
      occurredOn: '2020-08-15',
    })
    expect(missingCategory.status).toBe(422)
    expect((missingCategory.body as ErrorBody).error.code).toBe('VALIDATION_ERROR')

    const malformedCategory = await postExpense(user.cookie, {
      categoryId: 'no-es-uuid',
      amountCents: 1000,
      occurredOn: '2020-08-15',
    })
    expect(malformedCategory.status).toBe(400)
    expect((malformedCategory.body as ErrorBody).error.code).toBe('BAD_REQUEST')

    const unknownCategory = await postExpense(user.cookie, {
      categoryId: randomUUID(),
      amountCents: 1000,
      occurredOn: '2020-08-15',
    })
    expect(unknownCategory.status).toBe(404)
    expect((unknownCategory.body as ErrorBody).error.code).toBe('NOT_FOUND')

    const longDescription = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 1000,
      occurredOn: '2020-08-15',
      description: 'x'.repeat(161),
    })
    expect(longDescription.status).toBe(422)
    expect((longDescription.body as ErrorBody).error.code).toBe('VALIDATION_ERROR')

    const blankDescription = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 1000,
      occurredOn: '2020-08-15',
      description: '   ',
    })
    expect(blankDescription.status).toBe(422)

    const wrongType = await request('/api/expenses', {
      method: 'POST',
      headers: { cookie: user.cookie, 'content-type': 'text/plain' },
      body: JSON.stringify({ categoryId: first.id, amountCents: 1000 }),
    })
    expect(wrongType.status).toBe(415)
    expect((wrongType.body as ErrorBody).error.code).toBe('UNSUPPORTED_MEDIA_TYPE')

    const malformed = await request('/api/expenses', {
      method: 'POST',
      headers: { cookie: user.cookie, 'content-type': 'application/json' },
      body: '{',
    })
    expect(malformed.status).toBe(400)
    expect((malformed.body as ErrorBody).error.code).toBe('BAD_REQUEST')
    expect(expenseCount(user.userId)).toBe(0)

    const created = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 5000,
      occurredOn: '2020-08-15',
    })
    expect(created.status).toBe(201)
    const expense = created.body as ExpenseBody

    const patchInvalidAmount = await patchExpense(user.cookie, expense.id, { amountCents: 0 })
    expect(patchInvalidAmount.status).toBe(422)
    expect((patchInvalidAmount.body as ErrorBody).error.code).toBe('VALIDATION_ERROR')

    const patchInvalidDescription = await patchExpense(user.cookie, expense.id, {
      description: 'x'.repeat(161),
    })
    expect(patchInvalidDescription.status).toBe(422)

    const patchMalformedCategory = await patchExpense(user.cookie, expense.id, {
      categoryId: 'no-es-uuid',
    })
    expect(patchMalformedCategory.status).toBe(400)
    expect((patchMalformedCategory.body as ErrorBody).error.code).toBe('BAD_REQUEST')

    const patchUnknownCategory = await patchExpense(user.cookie, expense.id, {
      categoryId: randomUUID(),
    })
    expect(patchUnknownCategory.status).toBe(404)

    const unchanged = await getExpense(user.cookie, expense.id)
    expect(unchanged.status).toBe(200)
    expect((unchanged.body as ExpenseBody).amountCents).toBe(5000)
    expect((unchanged.body as ExpenseBody).categoryId).toBe(first.id)
  })

  it('elimina gastos en mes abierto y suma varios gastos por separado', async () => {
    const user = await createUser('delete')
    const categories = await getCategories(user.cookie)
    const [first, second] = categories
    if (!first || !second) {
      throw new Error('El usuario debe tener categorías')
    }

    const firstResponse = await postExpense(user.cookie, {
      categoryId: first.id,
      amountCents: 40_000,
      occurredOn: '2020-09-10',
    })
    const secondResponse = await postExpense(user.cookie, {
      categoryId: second.id,
      amountCents: 15_000,
      occurredOn: '2020-09-20',
    })
    expect(firstResponse.status).toBe(201)
    expect(secondResponse.status).toBe(201)
    const firstExpense = firstResponse.body as ExpenseBody
    const secondExpense = secondResponse.body as ExpenseBody

    const beforeDelete = await listExpenses(user.cookie, '2020-09')
    const beforeBody = beforeDelete.body as ExpensesListBody
    expect(beforeBody.data).toHaveLength(2)
    expect(beforeBody.totals.amountCents).toBe(55_000)

    const removed = await deleteExpense(user.cookie, firstExpense.id)
    expect(removed.status).toBe(204)
    expect(removed.body).toBeNull()

    const missing = await getExpense(user.cookie, firstExpense.id)
    expect(missing.status).toBe(404)
    expect((missing.body as ErrorBody).error.code).toBe('NOT_FOUND')

    const afterDelete = await listExpenses(user.cookie, '2020-09')
    const afterBody = afterDelete.body as ExpensesListBody
    expect(afterBody.data).toHaveLength(1)
    expect(afterBody.data[0]?.id).toBe(secondExpense.id)
    expect(afterBody.totals.amountCents).toBe(15_000)
    expect(expenseCount(user.userId)).toBe(1)
  })

  it('AC-AUTH-03 y AC-VAL-03 aíslan recursos ajenos y validan UUID en la ruta', async () => {
    const owner = await createUser('owner')
    const other = await createUser('other')
    const ownerCategories = await getCategories(owner.cookie)
    const otherCategories = await getCategories(other.cookie)
    const [ownerFirst] = ownerCategories
    const [otherFirst] = otherCategories
    if (!ownerFirst || !otherFirst) {
      throw new Error('Los usuarios deben tener categorías')
    }

    const foreignCategoryCreate = await postExpense(other.cookie, {
      categoryId: ownerFirst.id,
      amountCents: 1000,
      occurredOn: '2020-10-10',
    })
    expect(foreignCategoryCreate.status).toBe(404)
    expect((foreignCategoryCreate.body as ErrorBody).error.code).toBe('NOT_FOUND')

    const createdResponse = await postExpense(owner.cookie, {
      categoryId: ownerFirst.id,
      amountCents: 50_000,
      occurredOn: '2020-10-10',
    })
    expect(createdResponse.status).toBe(201)
    const created = createdResponse.body as ExpenseBody

    const anonymousList = await request('/api/expenses')
    expect(anonymousList.status).toBe(401)
    expect((anonymousList.body as ErrorBody).error.code).toBe('UNAUTHENTICATED')

    const anonymousCreate = await request('/api/expenses', {
      method: 'POST',
      body: { categoryId: ownerFirst.id, amountCents: 1000 },
    })
    expect(anonymousCreate.status).toBe(401)

    const otherList = await listExpenses(other.cookie, '2020-10')
    expect(otherList.status).toBe(200)
    expect((otherList.body as ExpensesListBody).data).toEqual([])

    const foreignGet = await getExpense(other.cookie, created.id)
    expect(foreignGet.status).toBe(404)
    expect((foreignGet.body as ErrorBody).error.code).toBe('NOT_FOUND')

    const foreignPatch = await patchExpense(other.cookie, created.id, {
      categoryId: otherFirst.id,
      amountCents: 1,
    })
    expect(foreignPatch.status).toBe(404)

    const foreignDelete = await deleteExpense(other.cookie, created.id)
    expect(foreignDelete.status).toBe(404)

    const ownerGet = await getExpense(owner.cookie, created.id)
    expect(ownerGet.status).toBe(200)
    expect((ownerGet.body as ExpenseBody).amountCents).toBe(50_000)
    expect((ownerGet.body as ExpenseBody).categoryId).toBe(ownerFirst.id)

    const malformedGet = await getExpense(owner.cookie, 'no-es-uuid')
    expect(malformedGet.status).toBe(400)
    expect((malformedGet.body as ErrorBody).error.code).toBe('BAD_REQUEST')

    const malformedPatch = await patchExpense(owner.cookie, 'no-es-uuid', {
      amountCents: 1000,
    })
    expect(malformedPatch.status).toBe(400)

    const malformedDelete = await deleteExpense(owner.cookie, 'no-es-uuid')
    expect(malformedDelete.status).toBe(400)
  })
})
