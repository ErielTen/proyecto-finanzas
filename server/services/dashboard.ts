import { and, asc, eq, lt, desc, inArray } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import {
  categories,
  expenses,
  incomeAllocations,
  incomes,
  monthCategoryBalances,
  monthClosures,
} from '../database/schema'
import { isValidMonth, isFutureMonth } from '../../shared/domain/dates'
import { getDb } from '../utils/database'
import type * as schema from '../database/schema'
import { badRequest, conflict, unprocessable } from '../utils/errors'

export type DashboardDatabase = BetterSQLite3Database<typeof schema>

export interface DashboardCategory {
  categoryId: string
  categoryName: string
  position: number
  percentageBp: number
  carryInCents: number
  assignedCents: number
  spentCents: number
  availableCents: number
  debtCents: number
}

export interface DashboardView {
  month: string
  status: 'open' | 'closed'
  currency: 'USD'
  categories: DashboardCategory[]
  totals: {
    carryInCents: number
    assignedCents: number
    spentCents: number
    availableCents: number
    debtCents: number
    surplusCents: number
  }
}

function pendingPreviousMovement(database: DashboardDatabase, userId: string, month: string): boolean {
  const movements = database
    .select({ yearMonth: incomes.yearMonth })
    .from(incomes)
    .where(and(eq(incomes.userId, userId), lt(incomes.yearMonth, month)))
    .all()
    .concat(
      database
        .select({ yearMonth: expenses.yearMonth })
        .from(expenses)
        .where(and(eq(expenses.userId, userId), lt(expenses.yearMonth, month)))
        .all(),
    )

  const distinct = new Set(movements.map((item) => item.yearMonth))
  for (const movementMonth of distinct) {
    const closure = database
      .select({ id: monthClosures.id })
      .from(monthClosures)
      .where(and(eq(monthClosures.userId, userId), eq(monthClosures.yearMonth, movementMonth)))
      .get()
    if (!closure) return true
  }
  return false
}

function latestCarryIn(database: DashboardDatabase, userId: string, month: string): Map<string, number> {
  const latest = database
    .select({ id: monthClosures.id, yearMonth: monthClosures.yearMonth })
    .from(monthClosures)
    .where(and(eq(monthClosures.userId, userId), lt(monthClosures.yearMonth, month)))
    .orderBy(desc(monthClosures.yearMonth))
    .limit(1)
    .get()

  const result = new Map<string, number>()
  if (!latest) return result

  const balances = database
    .select({
      categoryId: monthCategoryBalances.categoryId,
      closingBalanceCents: monthCategoryBalances.closingBalanceCents,
    })
    .from(monthCategoryBalances)
    .where(eq(monthCategoryBalances.closureId, latest.id))
    .all()

  for (const balance of balances) {
    result.set(balance.categoryId, balance.closingBalanceCents)
  }
  return result
}

export function getDashboard(userId: string, month: string, database: DashboardDatabase = getDb()): DashboardView {
  if (!isValidMonth(month)) throw badRequest('Mes inválido')
  if (isFutureMonth(month)) throw unprocessable('FUTURE_MONTH', 'El mes no puede ser futuro')
  if (pendingPreviousMovement(database, userId, month)) {
    throw conflict('MONTH_STATE_CONFLICT', 'Hay meses anteriores con movimientos sin cierre')
  }

  const closure = database
    .select()
    .from(monthClosures)
    .where(and(eq(monthClosures.userId, userId), eq(monthClosures.yearMonth, month)))
    .get()

  const ownedCategories = database
    .select({
      id: categories.id,
      name: categories.name,
      position: categories.position,
      percentageBp: categories.percentageBp,
    })
    .from(categories)
    .where(eq(categories.userId, userId))
    .orderBy(asc(categories.position))
    .all()

  if (closure) {
    const stored = database
      .select({
        categoryId: monthCategoryBalances.categoryId,
        categoryName: categories.name,
        position: categories.position,
        percentageBp: monthCategoryBalances.percentageBp,
        carryInCents: monthCategoryBalances.carryInCents,
        assignedCents: monthCategoryBalances.assignedCents,
        spentCents: monthCategoryBalances.spentCents,
        closingBalanceCents: monthCategoryBalances.closingBalanceCents,
      })
      .from(monthCategoryBalances)
      .innerJoin(categories, eq(monthCategoryBalances.categoryId, categories.id))
      .where(eq(monthCategoryBalances.closureId, closure.id))
      .orderBy(asc(categories.position))
      .all()

    const dashboardCategories = stored.map((item) => {
      const availableCents = item.closingBalanceCents
      return {
        categoryId: item.categoryId,
        categoryName: item.categoryName,
        position: item.position,
        percentageBp: item.percentageBp,
        carryInCents: item.carryInCents,
        assignedCents: item.assignedCents,
        spentCents: item.spentCents,
        availableCents,
        debtCents: Math.max(0, -availableCents),
      }
    })

    const totals = {
      carryInCents: dashboardCategories.reduce((sum, item) => sum + item.carryInCents, 0),
      assignedCents: dashboardCategories.reduce((sum, item) => sum + item.assignedCents, 0),
      spentCents: dashboardCategories.reduce((sum, item) => sum + item.spentCents, 0),
      availableCents: dashboardCategories.reduce((sum, item) => sum + item.availableCents, 0),
      debtCents: dashboardCategories.reduce((sum, item) => sum + item.debtCents, 0),
      surplusCents: dashboardCategories.reduce((sum, item) => sum + Math.max(0, item.availableCents), 0),
    }

    return { month, status: 'closed', currency: 'USD', categories: dashboardCategories, totals }
  }

  const carryIn = latestCarryIn(database, userId, month)
  const categoryIds = ownedCategories.map((category) => category.id)

  const incomeAllocationsByCategory = categoryIds.length
    ? database
        .select({
          categoryId: incomeAllocations.categoryId,
          amountCents: incomeAllocations.amountCents,
        })
        .from(incomeAllocations)
        .innerJoin(incomes, eq(incomeAllocations.incomeId, incomes.id))
        .where(and(eq(incomes.userId, userId), eq(incomes.yearMonth, month), inArray(incomeAllocations.categoryId, categoryIds)))
        .all()
    : []

  const assigned = new Map<string, number>()
  for (const row of incomeAllocationsByCategory) {
    assigned.set(row.categoryId, (assigned.get(row.categoryId) ?? 0) + row.amountCents)
  }

  const expenseRows = categoryIds.length
    ? database
        .select({ categoryId: expenses.categoryId, amountCents: expenses.amountCents })
        .from(expenses)
        .where(and(eq(expenses.userId, userId), eq(expenses.yearMonth, month), inArray(expenses.categoryId, categoryIds)))
        .all()
    : []

  const spent = new Map<string, number>()
  for (const row of expenseRows) {
    spent.set(row.categoryId, (spent.get(row.categoryId) ?? 0) + row.amountCents)
  }

  const dashboardCategories = ownedCategories.map((category) => {
    const carryInCents = carryIn.get(category.id) ?? 0
    const assignedCents = assigned.get(category.id) ?? 0
    const spentCents = spent.get(category.id) ?? 0
    const availableCents = carryInCents + assignedCents - spentCents
    return {
      categoryId: category.id,
      categoryName: category.name,
      position: category.position,
      percentageBp: category.percentageBp,
      carryInCents,
      assignedCents,
      spentCents,
      availableCents,
      debtCents: Math.max(0, -availableCents),
    }
  })

  const totals = {
    carryInCents: dashboardCategories.reduce((sum, item) => sum + item.carryInCents, 0),
    assignedCents: dashboardCategories.reduce((sum, item) => sum + item.assignedCents, 0),
    spentCents: dashboardCategories.reduce((sum, item) => sum + item.spentCents, 0),
    availableCents: dashboardCategories.reduce((sum, item) => sum + item.availableCents, 0),
    debtCents: dashboardCategories.reduce((sum, item) => sum + item.debtCents, 0),
    surplusCents: dashboardCategories.reduce((sum, item) => sum + Math.max(0, item.availableCents), 0),
  }

  return { month, status: 'open', currency: 'USD', categories: dashboardCategories, totals }
}
