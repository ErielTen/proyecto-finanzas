import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { categories, incomeAllocations, incomes } from '../database/schema'
import { isFutureDate, monthFromDate, nowIso, toDateInPanama } from '../../shared/domain/dates'
import { allocateIncome } from '../../shared/domain/money'
import type { CreateIncomeInput, UpdateIncomeInput } from '../schemas/incomes'
import { getDb, withImmediateTransaction } from '../utils/database'
import { conflict, notFound, unprocessable } from '../utils/errors'
import { assertMonthOpen, isMonthClosed } from './months'

export interface IncomeAllocationView {
  categoryId: string
  categoryName: string
  percentageBp: number
  amountCents: number
}

export interface IncomeView {
  id: string
  amountCents: number
  occurredOn: string
  month: string
  description: string | null
  allocations: IncomeAllocationView[]
  createdAt: string
  updatedAt: string
}

export interface IncomesResponse {
  month: string
  data: IncomeView[]
  totals: { amountCents: number }
}

type IncomeRow = typeof incomes.$inferSelect

function buildIncomeViews(rows: IncomeRow[]): IncomeView[] {
  if (rows.length === 0) {
    return []
  }

  const allocationRows = getDb()
    .select({
      incomeId: incomeAllocations.incomeId,
      categoryId: incomeAllocations.categoryId,
      categoryName: categories.name,
      percentageBp: incomeAllocations.percentageBp,
      amountCents: incomeAllocations.amountCents,
    })
    .from(incomeAllocations)
    .innerJoin(categories, eq(incomeAllocations.categoryId, categories.id))
    .where(
      inArray(
        incomeAllocations.incomeId,
        rows.map((row) => row.id),
      ),
    )
    .orderBy(asc(categories.position))
    .all()

  const allocationsByIncome = new Map<string, IncomeAllocationView[]>()
  for (const { incomeId, ...allocation } of allocationRows) {
    const current = allocationsByIncome.get(incomeId) ?? []
    current.push(allocation)
    allocationsByIncome.set(incomeId, current)
  }

  return rows.map((income) => ({
    id: income.id,
    amountCents: income.amountCents,
    occurredOn: income.occurredOn,
    month: income.yearMonth,
    description: income.description,
    allocations: allocationsByIncome.get(income.id) ?? [],
    createdAt: income.createdAt,
    updatedAt: income.updatedAt,
  }))
}

function readIncomeById(userId: string, id: string): IncomeView | undefined {
  const row = getDb()
    .select()
    .from(incomes)
    .where(and(eq(incomes.id, id), eq(incomes.userId, userId)))
    .get()

  return row ? buildIncomeViews([row])[0] : undefined
}

export function listIncomes(userId: string, month: string): IncomesResponse {
  const rows = getDb()
    .select()
    .from(incomes)
    .where(and(eq(incomes.userId, userId), eq(incomes.yearMonth, month)))
    .orderBy(desc(incomes.occurredOn), desc(incomes.createdAt))
    .all()

  const data = buildIncomeViews(rows)
  const amountCents = data.reduce((total, income) => total + income.amountCents, 0)

  return {
    month,
    data,
    totals: { amountCents },
  }
}

export function getIncome(userId: string, id: string): IncomeView {
  const income = readIncomeById(userId, id)
  if (!income) {
    throw notFound('Ingreso no encontrado')
  }
  return income
}

export function createIncome(userId: string, input: CreateIncomeInput): IncomeView {
  const occurredOn = input.occurredOn ?? toDateInPanama()
  if (isFutureDate(occurredOn)) {
    throw unprocessable('FUTURE_DATE', 'La fecha no puede ser futura')
  }

  const yearMonth = monthFromDate(occurredOn)

  return withImmediateTransaction(() => {
    assertMonthOpen(userId, yearMonth)

    const ownCategories = getDb()
      .select({
        id: categories.id,
        percentageBp: categories.percentageBp,
      })
      .from(categories)
      .where(eq(categories.userId, userId))
      .orderBy(asc(categories.position))
      .all()

    if (ownCategories.length !== 3) {
      throw new Error('El usuario debe tener exactamente tres categorías')
    }

    const allocated = allocateIncome(
      input.amountCents,
      ownCategories.map((category) => category.percentageBp),
    )
    const id = randomUUID()
    const now = nowIso()
    const db = getDb()

    db.insert(incomes)
      .values({
        id,
        userId,
        amountCents: input.amountCents,
        occurredOn,
        yearMonth,
        description: input.description ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    db.insert(incomeAllocations)
      .values(
        ownCategories.map((category, index) => ({
          incomeId: id,
          categoryId: category.id,
          percentageBp: category.percentageBp,
          amountCents: allocated[index] ?? 0,
        })),
      )
      .run()

    return readIncomeById(userId, id)!
  })
}

export function updateIncome(
  userId: string,
  id: string,
  input: UpdateIncomeInput,
): IncomeView {
  return withImmediateTransaction(() => {
    const db = getDb()
    const existing = db
      .select()
      .from(incomes)
      .where(and(eq(incomes.id, id), eq(incomes.userId, userId)))
      .get()

    if (!existing) {
      throw notFound('Ingreso no encontrado')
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

    const amountCents = input.amountCents ?? existing.amountCents
    const description = input.description === undefined ? existing.description : input.description
    const updatedAt = nowIso()

    db.update(incomes)
      .set({
        amountCents,
        occurredOn,
        yearMonth,
        description,
        updatedAt,
      })
      .where(and(eq(incomes.id, id), eq(incomes.userId, userId)))
      .run()

    if (amountCents !== existing.amountCents) {
      const storedAllocations = db
        .select({
          categoryId: incomeAllocations.categoryId,
          percentageBp: incomeAllocations.percentageBp,
        })
        .from(incomeAllocations)
        .innerJoin(categories, eq(incomeAllocations.categoryId, categories.id))
        .where(eq(incomeAllocations.incomeId, id))
        .orderBy(asc(categories.position))
        .all()

      const allocated = allocateIncome(
        amountCents,
        storedAllocations.map((allocation) => allocation.percentageBp),
      )

      storedAllocations.forEach((allocation, index) => {
        db.update(incomeAllocations)
          .set({ amountCents: allocated[index] ?? 0 })
          .where(
            and(
              eq(incomeAllocations.incomeId, id),
              eq(incomeAllocations.categoryId, allocation.categoryId),
            ),
          )
          .run()
      })
    }

    return readIncomeById(userId, id)!
  })
}

export function deleteIncome(userId: string, id: string): void {
  withImmediateTransaction(() => {
    const existing = getDb()
      .select({ id: incomes.id, yearMonth: incomes.yearMonth })
      .from(incomes)
      .where(and(eq(incomes.id, id), eq(incomes.userId, userId)))
      .get()

    if (!existing) {
      throw notFound('Ingreso no encontrado')
    }
    if (isMonthClosed(userId, existing.yearMonth)) {
      throw conflict('MONTH_CLOSED', 'El mes está cerrado')
    }

    getDb()
      .delete(incomes)
      .where(and(eq(incomes.id, id), eq(incomes.userId, userId)))
      .run()
  })
}
