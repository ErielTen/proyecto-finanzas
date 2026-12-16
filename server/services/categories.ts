import { randomUUID } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { categories } from '../database/schema'
import type { CategoryUpdateInput } from '../schemas/categories'
import { nowIso } from '../../shared/domain/dates'
import { BASIS_POINTS_TOTAL } from '../../shared/domain/money'
import { getDb, withImmediateTransaction } from '../utils/database'
import { badRequest, conflict, notFound, unprocessable } from '../utils/errors'

const categoryIdSchema = z.string().uuid()

export interface CategoryView {
  id: string
  name: string
  position: number
  percentageBp: number
}

export interface CategoriesResponse {
  data: CategoryView[]
  sumPercentageBp: number
}

function readCategories(userId: string): CategoryView[] {
  return getDb()
    .select({
      id: categories.id,
      name: categories.name,
      position: categories.position,
      percentageBp: categories.percentageBp,
    })
    .from(categories)
    .where(eq(categories.userId, userId))
    .orderBy(categories.position)
    .all()
}

export function listCategories(userId: string): CategoriesResponse {
  const data = readCategories(userId)
  return {
    data,
    sumPercentageBp: data.reduce((total, category) => total + category.percentageBp, 0),
  }
}

export function updateCategories(
  userId: string,
  items: CategoryUpdateInput[],
): CategoriesResponse {
  for (const item of items) {
    if (!categoryIdSchema.safeParse(item.id).success) {
      throw badRequest('ID de categoría inválido')
    }
  }

  return withImmediateTransaction(() => {
    const ownCategories = readCategories(userId)
    const ownIds = new Set(ownCategories.map((category) => category.id))
    if (!items.every((item) => ownIds.has(item.id))) {
      throw notFound('Categoría no encontrada')
    }

    const sumPercentageBp = items.reduce((total, item) => total + item.percentageBp, 0)
    if (sumPercentageBp !== BASIS_POINTS_TOTAL) {
      throw unprocessable(
        'PERCENTAGES_SUM_INVALID',
        'Los porcentajes deben sumar exactamente 100%',
      )
    }

    const normalizedNames = items.map((item) => item.name.toLowerCase())
    if (new Set(normalizedNames).size !== items.length) {
      throw conflict(
        'CATEGORY_NAME_ALREADY_EXISTS',
        'Los nombres de las categorías deben ser únicos',
      )
    }

    const db = getDb()
    const updatedAt = nowIso()
    const temporaryNames: string[] = []
    const usedNames = new Set([
      ...ownCategories.map((category) => category.name.toLowerCase()),
      ...normalizedNames,
    ])
    for (let index = 0; index < items.length; index += 1) {
      let temporaryName = `__tmp_${randomUUID().replaceAll('-', '')}`
      while (usedNames.has(temporaryName)) {
        temporaryName = `__tmp_${randomUUID().replaceAll('-', '')}`
      }
      usedNames.add(temporaryName)
      temporaryNames.push(temporaryName)
    }

    items.forEach((item, index) => {
      db.update(categories)
        .set({ name: temporaryNames[index]!, updatedAt })
        .where(and(eq(categories.id, item.id), eq(categories.userId, userId)))
        .run()
    })

    for (const item of items) {
      db.update(categories)
        .set({
          name: item.name,
          percentageBp: item.percentageBp,
          updatedAt,
        })
        .where(and(eq(categories.id, item.id), eq(categories.userId, userId)))
        .run()
    }

    return listCategories(userId)
  })
}
