import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, inArray, lt, sql } from 'drizzle-orm'
import { calculateCategoryClose, sumCloseTotals } from '../../shared/domain/money'
import {
  compareMonths,
  isFutureMonth,
  isValidMonth,
  nowIso,
  toMonthInPanama,
} from '../../shared/domain/dates'
import {
  categories,
  expenses,
  incomeAllocations,
  incomes,
  monthCategoryBalances,
  monthClosures,
} from '../database/schema'
import { getDb, withImmediateTransaction } from '../utils/database'
import { badRequest, conflict, unprocessable } from '../utils/errors'

export interface MonthListItem {
  month: string
  status: 'open' | 'closed'
  closedAt: string | null
  debtCents: number
  surplusCents: number
}

export interface ClosureCategoryView {
  categoryId: string
  categoryName: string
  percentageBp: number
  carryInCents: number
  assignedCents: number
  spentCents: number
  availableCents: number
  debtCents: number
}

export interface ClosureView {
  month: string
  status: 'closed'
  closedAt: string
  categories: ClosureCategoryView[]
  totals: {
    carryInCents: number
    assignedCents: number
    spentCents: number
    availableCents: number
    debtCents: number
    surplusCents: number
  }
}

export interface MonthDetailView {
  month: string
  status: 'open' | 'closed'
  canClose: boolean
  closure: ClosureView | null
}

interface BalanceRow {
  categoryId: string
  closingBalanceCents: number
}

function parseMonth(month: string): string {
  if (!isValidMonth(month)) throw badRequest('Mes inválido')
  return month
}

function assertNotFutureMonth(month: string): void {
  if (isFutureMonth(month)) {
    throw unprocessable('FUTURE_MONTH', 'El mes no puede ser futuro')
  }
}

function readCategories(userId: string) {
  return getDb()
    .select()
    .from(categories)
    .where(eq(categories.userId, userId))
    .orderBy(asc(categories.position))
    .all()
}

function findLatestClosureBefore(userId: string, month: string): Map<string, number> {
  const closure = getDb()
    .select()
    .from(monthClosures)
    .where(and(eq(monthClosures.userId, userId), lt(monthClosures.yearMonth, month)))
    .orderBy(desc(monthClosures.yearMonth))
    .get()

  if (!closure) return new Map()

  const rows: BalanceRow[] = getDb()
    .select({
      categoryId: monthCategoryBalances.categoryId,
      closingBalanceCents: monthCategoryBalances.closingBalanceCents,
    })
    .from(monthCategoryBalances)
    .where(eq(monthCategoryBalances.closureId, closure.id))
    .all()

  return new Map(rows.map((row) => [row.categoryId, row.closingBalanceCents]))
}

function findPendingPreviousMovement(userId: string, month: string): string | null {
  const movementMonths = new Set([
    ...getDb()
      .select({ month: incomes.yearMonth })
      .from(incomes)
      .where(and(eq(incomes.userId, userId), lt(incomes.yearMonth, month)))
      .all()
      .map((row) => row.month),
    ...getDb()
      .select({ month: expenses.yearMonth })
      .from(expenses)
      .where(and(eq(expenses.userId, userId), lt(expenses.yearMonth, month)))
      .all()
      .map((row) => row.month),
  ])

  if (movementMonths.size === 0) return null

  const closedMonths = new Set(
    getDb()
      .select({ month: monthClosures.yearMonth })
      .from(monthClosures)
      .where(
        and(
          eq(monthClosures.userId, userId),
          inArray(monthClosures.yearMonth, [...movementMonths]),
        ),
      )
      .all()
      .map((row) => row.month),
  )

  return [...movementMonths]
    .filter((movementMonth) => !closedMonths.has(movementMonth))
    .sort(compareMonths)[0] ?? null
}

function assertNoPendingPreviousMovement(userId: string, month: string): void {
  const pendingMonth = findPendingPreviousMovement(userId, month)
  if (pendingMonth) {
    throw conflict(
      'MONTH_STATE_CONFLICT',
      'Hay un mes anterior con movimientos sin cerrar',
      { month: pendingMonth },
    )
  }
}

function readMovementTotals(userId: string, month: string) {
  const assignedRows = getDb()
    .select({
      categoryId: incomeAllocations.categoryId,
      amountCents: sql<number>`coalesce(sum(${incomeAllocations.amountCents}), 0)`,
    })
    .from(incomeAllocations)
    .innerJoin(incomes, eq(incomes.id, incomeAllocations.incomeId))
    .where(and(eq(incomes.userId, userId), eq(incomes.yearMonth, month)))
    .groupBy(incomeAllocations.categoryId)
    .all()
  const spentRows = getDb()
    .select({
      categoryId: expenses.categoryId,
      amountCents: sql<number>`coalesce(sum(${expenses.amountCents}), 0)`,
    })
    .from(expenses)
    .where(and(eq(expenses.userId, userId), eq(expenses.yearMonth, month)))
    .groupBy(expenses.categoryId)
    .all()

  return {
    assignedByCategory: new Map(assignedRows.map((row) => [row.categoryId, row.amountCents])),
    spentByCategory: new Map(spentRows.map((row) => [row.categoryId, row.amountCents])),
  }
}

function readClosureView(userId: string, closure: typeof monthClosures.$inferSelect): ClosureView {
  const rows = getDb()
    .select({
      categoryId: categories.id,
      categoryName: categories.name,
      percentageBp: monthCategoryBalances.percentageBp,
      carryInCents: monthCategoryBalances.carryInCents,
      assignedCents: monthCategoryBalances.assignedCents,
      spentCents: monthCategoryBalances.spentCents,
      closingBalanceCents: monthCategoryBalances.closingBalanceCents,
    })
    .from(monthCategoryBalances)
    .innerJoin(categories, eq(categories.id, monthCategoryBalances.categoryId))
    .where(
      and(
        eq(monthCategoryBalances.closureId, closure.id),
        eq(categories.userId, userId),
      ),
    )
    .orderBy(asc(categories.position))
    .all()

  if (rows.length !== 3) throw new Error('El cierre debe contener tres balances')

  const results = rows.map((row) => {
    const calculated = calculateCategoryClose({
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      percentageBp: row.percentageBp,
      carryInCents: row.carryInCents,
      assignedCents: row.assignedCents,
      spentCents: row.spentCents,
    })
    if (calculated.closingBalanceCents !== row.closingBalanceCents) {
      throw new Error('El balance almacenado no respeta la fórmula del cierre')
    }
    return calculated
  })

  return {
    month: closure.yearMonth,
    status: 'closed',
    closedAt: closure.closedAt,
    categories: results.map((result) => ({
      categoryId: result.categoryId,
      categoryName: result.categoryName,
      percentageBp: result.percentageBp,
      carryInCents: result.carryInCents,
      assignedCents: result.assignedCents,
      spentCents: result.spentCents,
      availableCents: result.closingBalanceCents,
      debtCents: result.debtCents,
    })),
    totals: sumCloseTotals(results),
  }
}

function readOpenCategoryBalances(userId: string, month: string) {
  const categoryRows = readCategories(userId)
  const carryInByCategory = findLatestClosureBefore(userId, month)
  const { assignedByCategory, spentByCategory } = readMovementTotals(userId, month)

  return categoryRows.map((category) =>
    calculateCategoryClose({
      categoryId: category.id,
      categoryName: category.name,
      percentageBp: category.percentageBp,
      carryInCents: carryInByCategory.get(category.id) ?? 0,
      assignedCents: assignedByCategory.get(category.id) ?? 0,
      spentCents: spentByCategory.get(category.id) ?? 0,
    }),
  )
}

export function isMonthClosed(userId: string, yearMonth: string): boolean {
  const closure = getDb()
    .select({ id: monthClosures.id })
    .from(monthClosures)
    .where(and(eq(monthClosures.userId, userId), eq(monthClosures.yearMonth, yearMonth)))
    .get()

  return closure !== undefined
}

export function assertMonthOpen(userId: string, yearMonth: string): void {
  if (isMonthClosed(userId, yearMonth)) {
    throw conflict('MONTH_CLOSED', 'El mes está cerrado')
  }
}

export function listMonths(userId: string, limit: number): { data: MonthListItem[] } {
  const userClosures = getDb()
    .select()
    .from(monthClosures)
    .where(eq(monthClosures.userId, userId))
    .all()
  const closuresByMonth = new Map(userClosures.map((closure) => [closure.yearMonth, closure]))
  const months = new Set([
    ...userClosures.map((closure) => closure.yearMonth),
    ...getDb()
      .select({ month: incomes.yearMonth })
      .from(incomes)
      .where(eq(incomes.userId, userId))
      .all()
      .map((row) => row.month),
    ...getDb()
      .select({ month: expenses.yearMonth })
      .from(expenses)
      .where(eq(expenses.userId, userId))
      .all()
      .map((row) => row.month),
    toMonthInPanama(),
  ])

  return {
    data: [...months]
      .sort((left, right) => compareMonths(right, left))
      .slice(0, limit)
      .map((month) => {
        const closure = closuresByMonth.get(month)
        if (closure) {
          const view = readClosureView(userId, closure)
          return {
            month,
            status: 'closed',
            closedAt: closure.closedAt,
            debtCents: view.totals.debtCents,
            surplusCents: view.totals.surplusCents,
          }
        }

        const values = readOpenCategoryBalances(userId, month)
        return {
          month,
          status: 'open',
          closedAt: null,
          debtCents: values.reduce((total, category) => total + category.debtCents, 0),
          surplusCents: values.reduce((total, category) => total + category.surplusCents, 0),
        }
      }),
  }
}

export function getMonth(userId: string, value: string): MonthDetailView {
  const month = parseMonth(value)
  assertNotFutureMonth(month)

  const closure = getDb()
    .select()
    .from(monthClosures)
    .where(and(eq(monthClosures.userId, userId), eq(monthClosures.yearMonth, month)))
    .get()

  if (closure) {
    return {
      month,
      status: 'closed',
      canClose: false,
      closure: readClosureView(userId, closure),
    }
  }

  return {
    month,
    status: 'open',
    canClose: findPendingPreviousMovement(userId, month) === null,
    closure: null,
  }
}

export function closeMonth(userId: string, value: string): ClosureView {
  const month = parseMonth(value)

  return withImmediateTransaction(() => {
    assertNotFutureMonth(month)

    const existing = getDb()
      .select()
      .from(monthClosures)
      .where(and(eq(monthClosures.userId, userId), eq(monthClosures.yearMonth, month)))
      .get()
    if (existing) return readClosureView(userId, existing)

    assertNoPendingPreviousMovement(userId, month)

    const categoryRows = readCategories(userId)
    if (categoryRows.length !== 3) throw new Error('El usuario debe tener tres categorías')

    const carryInByCategory = findLatestClosureBefore(userId, month)
    const { assignedByCategory, spentByCategory } = readMovementTotals(userId, month)
    const closingValues = categoryRows.map((category) =>
      calculateCategoryClose({
        categoryId: category.id,
        categoryName: category.name,
        percentageBp: category.percentageBp,
        carryInCents: carryInByCategory.get(category.id) ?? 0,
        assignedCents: assignedByCategory.get(category.id) ?? 0,
        spentCents: spentByCategory.get(category.id) ?? 0,
      }),
    )
    const timestamp = nowIso()
    const closure = {
      id: randomUUID(),
      userId,
      yearMonth: month,
      closedAt: timestamp,
      createdAt: timestamp,
    }

    getDb().insert(monthClosures).values(closure).run()
    for (const balance of closingValues) {
      getDb()
        .insert(monthCategoryBalances)
        .values({
          closureId: closure.id,
          categoryId: balance.categoryId,
          percentageBp: balance.percentageBp,
          carryInCents: balance.carryInCents,
          assignedCents: balance.assignedCents,
          spentCents: balance.spentCents,
          closingBalanceCents: balance.closingBalanceCents,
        })
        .run()
    }

    const persistedClosure = getDb()
      .select()
      .from(monthClosures)
      .where(and(eq(monthClosures.userId, userId), eq(monthClosures.yearMonth, month)))
      .get()
    if (!persistedClosure) throw new Error('No se pudo leer el cierre persistido')

    return readClosureView(userId, persistedClosure)
  })
}
