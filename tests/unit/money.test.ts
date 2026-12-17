import { describe, expect, it } from 'vitest'
import {
  allocateIncome,
  formatUsd,
  MAX_AMOUNT_CENTS,
  sumCents,
} from '../../shared/domain/money'

describe('reparto de ingresos', () => {
  it('reparte un monto exacto con porcentajes 50/30/20', () => {
    expect(allocateIncome(300_000, [5000, 3000, 2000])).toEqual([
      150_000, 90_000, 60_000,
    ])
  })

  it('asigna el residuo al mayor residuo fraccionario', () => {
    expect(allocateIncome(10_001, [5000, 3000, 2000])).toEqual([5001, 3000, 2000])
    expect(allocateIncome(10_001, [3333, 3333, 3334])).toEqual([3333, 3333, 3335])
    expect(allocateIncome(100, [3333, 3333, 3334])).toEqual([33, 33, 34])
  })

  it('desempata por posición ascendente', () => {
    expect(allocateIncome(1, [5000, 5000, 0])).toEqual([1, 0, 0])
  })

  it('la suma de asignaciones siempre coincide con el monto', () => {
    for (const amount of [1, 2, 7, 99, 101, 9_999_999_999]) {
      const allocations = allocateIncome(amount, [3333, 3333, 3334])
      expect(sumCents(allocations)).toBe(amount)
      expect(allocations.every((value) => value >= 0)).toBe(true)
    }
  })

  it('rechaza montos inválidos', () => {
    expect(() => allocateIncome(0, [5000, 3000, 2000])).toThrow()
    expect(() => allocateIncome(-1, [5000, 3000, 2000])).toThrow()
    expect(() => allocateIncome(MAX_AMOUNT_CENTS + 1, [5000, 3000, 2000])).toThrow()
    expect(() => allocateIncome(10.5, [5000, 3000, 2000])).toThrow()
  })

  it('rechaza porcentajes inválidos', () => {
    expect(() => allocateIncome(100, [5000, 5000])).toThrow()
    expect(() => allocateIncome(100, [5000, 5000, 0, 0])).toThrow()
    expect(() => allocateIncome(100, [-5000, 15000, 0])).toThrow()
    expect(() => allocateIncome(100, [5000, 5000, 1])).toThrow()
    expect(() => allocateIncome(100, [5000, 3000, 2000.5])).toThrow()
  })
})

describe('formato de dinero', () => {
  it('formatea centavos sin usar flotantes', () => {
    expect(formatUsd(123_456)).toBe('USD\u00A01,234.56')
    expect(formatUsd(-5)).toBe('-USD\u00A00.05')
  })
})
