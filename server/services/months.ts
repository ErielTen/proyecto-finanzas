import { and, eq } from 'drizzle-orm'
import { monthClosures } from '../database/schema'
import { getDb } from '../utils/database'
import { conflict } from '../utils/errors'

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
