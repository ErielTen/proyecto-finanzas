import { randomUUID } from 'node:crypto'
import { and, desc, eq } from 'drizzle-orm'
import { categories, expenses } from '../database/schema'
import { isFutureDate, monthFromDate, nowIso, toDateInPanama } from '../../shared/domain/dates'
import type { CreateExpenseInput, UpdateExpenseInput } from '../schemas/expenses'
import { uuidSchema } from '../schemas/fields'
import { getDb, withImmediateTransaction } from '../utils/database'
import { badRequest, conflict, notFound, unprocessable } from '../utils/errors'
import { assertMonthOpen, isMonthClosed } from './months'

export interface ExpenseView {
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

export interface ExpensesResponse {
  month: string
  data: ExpenseView[]
  totals: { amountCents: number }
}

function assertUuid(categoryId: string): void {
  if (!uuidSchema.safeParse(categoryId).success) {
    throw badRequest('ID de categoría inválido')
  }
}

function findOwnedCategory(userId: string, categoryId: string): { id: string } | undefined {
  return getDb()
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, categoryId), eq(categories.userId, userId)))
    .get()
}

function readExpenseById(userId: string, id: string): ExpenseView | undefined {
  return getDb()
    .select({
      id: expenses.id,
      categoryId: expenses.categoryId,
      categoryName: categories.name,
      amountCents: expenses.amountCents,
      occurredOn: expenses.occurredOn,
      month: expenses.yearMonth,
      description: expenses.description,
      createdAt: expenses.createdAt,
      updatedAt: expenses.updatedAt,
    })
    .from(expenses)
    .innerJoin(categories, eq(expenses.categoryId, categories.id))
    .where(and(eq(expenses.id, id), eq(expenses.userId, userId)))
    .get()
}

export function listExpenses(userId: string, month: string): ExpensesResponse {
  const data = getDb()
    .select({
      id: expenses.id,
      categoryId: expenses.categoryId,
      categoryName: categories.name,
      amountCents: expenses.amountCents,
      occurredOn: expenses.occurredOn,
      month: expenses.yearMonth,
      description: expenses.description,
      createdAt: expenses.createdAt,
      updatedAt: expenses.updatedAt,
    })
    .from(expenses)
    .innerJoin(categories, eq(expenses.categoryId, categories.id))
    .where(and(eq(expenses.userId, userId), eq(expenses.yearMonth, month)))
    .orderBy(desc(expenses.occurredOn), desc(expenses.createdAt))
    .all()

  const amountCents = data.reduce((total, expense) => total + expense.amountCents, 0)

  return {
    month,
    data,
    totals: { amountCents },
  }
}

export function getExpense(userId: string, id: string): ExpenseView {
  const expense = readExpenseById(userId, id)
  if (!expense) {
    throw notFound('Gasto no encontrado')
  }
  return expense
}

export function createExpense(userId: string, input: CreateExpenseInput): ExpenseView {
  assertUuid(input.categoryId)
  const occurredOn = input.occurredOn ?? toDateInPanama()
  if (isFutureDate(occurredOn)) {
    throw unprocessable('FUTURE_DATE', 'La fecha no puede ser futura')
  }

  const yearMonth = monthFromDate(occurredOn)

  return withImmediateTransaction(() => {
    if (!findOwnedCategory(userId, input.categoryId)) {
      throw notFound('Categoría no encontrada')
    }
    assertMonthOpen(userId, yearMonth)

    const id = randomUUID()
    const now = nowIso()
    getDb()
      .insert(expenses)
      .values({
        id,
        userId,
        categoryId: input.categoryId,
        amountCents: input.amountCents,
        occurredOn,
        yearMonth,
        description: input.description ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    return readExpenseById(userId, id)!
  })
}

export function updateExpense(
  userId: string,
  id: string,
  input: UpdateExpenseInput,
): ExpenseView {
  if (input.categoryId !== undefined) {
    assertUuid(input.categoryId)
  }

  return withImmediateTransaction(() => {
    const db = getDb()
    const existing = db
      .select()
      .from(expenses)
      .where(and(eq(expenses.id, id), eq(expenses.userId, userId)))
      .get()

    if (!existing) {
      throw notFound('Gasto no encontrado')
    }
    if (isMonthClosed(userId, existing.yearMonth)) {
      throw conflict('MONTH_CLOSED', 'El mes está cerrado')
    }

    const occurredOn = input.occurredOn ?? existing.occurredOn
    const yearMonth = monthFromDate(occurredOn)
    if (isFutureDate(occurredOn)) {
      throw unprocessable('FUTURE_DATE', 'La fecha no puede ser futura')
    }
    if (isMonthClosed(userId, yearMonth)) {
      throw conflict('MONTH_CLOSED', 'El mes está cerrado')
    }

    const categoryId = input.categoryId ?? existing.categoryId
    if (input.categoryId !== undefined && !findOwnedCategory(userId, categoryId)) {
      throw notFound('Categoría no encontrada')
    }

    const amountCents = input.amountCents ?? existing.amountCents
    const description = input.description === undefined ? existing.description : input.description
    const updatedAt = nowIso()

    db.update(expenses)
      .set({
        categoryId,
        amountCents,
        occurredOn,
        yearMonth,
        description,
        updatedAt,
      })
      .where(and(eq(expenses.id, id), eq(expenses.userId, userId)))
      .run()

    return readExpenseById(userId, id)!
  })
}

export function deleteExpense(userId: string, id: string): void {
  withImmediateTransaction(() => {
    const existing = getDb()
      .select({ id: expenses.id, yearMonth: expenses.yearMonth })
      .from(expenses)
      .where(and(eq(expenses.id, id), eq(expenses.userId, userId)))
      .get()

    if (!existing) {
      throw notFound('Gasto no encontrado')
    }
    if (isMonthClosed(userId, existing.yearMonth)) {
      throw conflict('MONTH_CLOSED', 'El mes está cerrado')
    }

    getDb()
      .delete(expenses)
      .where(and(eq(expenses.id, id), eq(expenses.userId, userId)))
      .run()
  })
}
