import { describe, expect, it } from 'vitest'
import { closeMonthBodySchema, monthLimitSchema } from '../../server/schemas/months'
import { calculateCategoryClose, sumCloseTotals } from '../../shared/domain/money'

describe('esquemas de cierre mensual', () => {
  it('exige confirmación literal true', () => {
    expect(closeMonthBodySchema.safeParse({ confirm: true }).success).toBe(true)
    expect(closeMonthBodySchema.safeParse({ confirm: false }).success).toBe(false)
    expect(closeMonthBodySchema.safeParse({}).success).toBe(false)
  })

  it('limita la consulta entre uno y veinticuatro meses', () => {
    expect(monthLimitSchema.safeParse(1).success).toBe(true)
    expect(monthLimitSchema.safeParse(24).success).toBe(true)
    expect(monthLimitSchema.safeParse(0).success).toBe(false)
    expect(monthLimitSchema.safeParse(25).success).toBe(false)
  })
})

describe('dominio de cierre mensual', () => {
  it('calcula closing, deuda y sobrante por categoría', () => {
    expect(calculateCategoryClose({
      categoryId: 'cat-1',
      categoryName: 'Necesidades',
      percentageBp: 5000,
      carryInCents: 0,
      assignedCents: 150_000,
      spentCents: 160_000,
    })).toEqual({
      categoryId: 'cat-1',
      categoryName: 'Necesidades',
      percentageBp: 5000,
      carryInCents: 0,
      assignedCents: 150_000,
      spentCents: 160_000,
      closingBalanceCents: -10_000,
      availableCents: -10_000,
      debtCents: 10_000,
      surplusCents: 0,
    })
  })

  it('suma deuda y sobrante sin netear categorías', () => {
    const values = [
      calculateCategoryClose({ categoryId: 'a', categoryName: 'A', percentageBp: 5000, carryInCents: 0, assignedCents: 150_000, spentCents: 160_000 }),
      calculateCategoryClose({ categoryId: 'b', categoryName: 'B', percentageBp: 3000, carryInCents: 0, assignedCents: 90_000, spentCents: 80_000 }),
      calculateCategoryClose({ categoryId: 'c', categoryName: 'C', percentageBp: 2000, carryInCents: 0, assignedCents: 60_000, spentCents: 50_000 }),
    ]

    expect(sumCloseTotals(values)).toEqual({
      carryInCents: 0,
      assignedCents: 300_000,
      spentCents: 290_000,
      availableCents: 10_000,
      debtCents: 10_000,
      surplusCents: 20_000,
    })
  })

  it('paga deuda solo al tener disponible positivo', () => {
    expect(calculateCategoryClose({ categoryId: 'a', categoryName: 'A', percentageBp: 5000, carryInCents: -10_000, assignedCents: 150_000, spentCents: 130_000 }).closingBalanceCents).toBe(10_000)
  })
})
