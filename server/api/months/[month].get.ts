import { and, eq, ne } from 'drizzle-orm'
import { defineEventHandler, getRouterParam } from 'h3'
import { isValidMonth } from '../../../shared/domain/dates'
import { expenses, incomes, monthClosures } from '../../database/schema'
import { getMonth } from '../../services/months'
import { getDb } from '../../utils/database'
import { requireUser } from '../../utils/auth'
import { apiHandler, badRequest, notFound } from '../../utils/errors'

function assertMonthBelongsToUser(userId: string, month: string): void {
  const hasOwnedClosure = getDb()
    .select({ id: monthClosures.id })
    .from(monthClosures)
    .where(and(eq(monthClosures.yearMonth, month), eq(monthClosures.userId, userId)))
    .get()
  const hasOwnedIncome = getDb()
    .select({ id: incomes.id })
    .from(incomes)
    .where(and(eq(incomes.yearMonth, month), eq(incomes.userId, userId)))
    .get()
  const hasOwnedExpense = getDb()
    .select({ id: expenses.id })
    .from(expenses)
    .where(and(eq(expenses.yearMonth, month), eq(expenses.userId, userId)))
    .get()

  if (hasOwnedClosure || hasOwnedIncome || hasOwnedExpense) return

  const hasForeignClosure = getDb()
    .select({ id: monthClosures.id })
    .from(monthClosures)
    .where(and(eq(monthClosures.yearMonth, month), ne(monthClosures.userId, userId)))
    .get()
  const hasForeignIncome = getDb()
    .select({ id: incomes.id })
    .from(incomes)
    .where(and(eq(incomes.yearMonth, month), ne(incomes.userId, userId)))
    .get()
  const hasForeignExpense = getDb()
    .select({ id: expenses.id })
    .from(expenses)
    .where(and(eq(expenses.yearMonth, month), ne(expenses.userId, userId)))
    .get()

  if (hasForeignClosure || hasForeignIncome || hasForeignExpense) {
    throw notFound()
  }
}

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const month = getRouterParam(event, 'month')
    if (!month || !isValidMonth(month)) throw badRequest('Mes inválido')
    const detail = getMonth(user.id, month)
    assertMonthBelongsToUser(user.id, month)
    return detail
  }),
)
