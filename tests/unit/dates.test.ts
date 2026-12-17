import { describe, expect, it } from 'vitest'
import {
  isFutureDate,
  isValidDate,
  isValidMonth,
  previousMonth,
  toDateInPanama,
  toMonthInPanama,
} from '../../shared/domain/dates'

describe('fechas de negocio', () => {
  it('usa America/Panama para la fecha y el mes actuales', () => {
    const instant = new Date('2026-12-16T04:30:00.000Z')
    expect(toDateInPanama(instant)).toBe('2026-12-15')
    expect(toMonthInPanama(instant)).toBe('2026-12')
  })

  it('valida fechas reales', () => {
    expect(isValidDate('2026-12-15')).toBe(true)
    expect(isValidDate('2024-02-29')).toBe(true)
    expect(isValidDate('2026-02-29')).toBe(false)
    expect(isValidDate('2026-13-01')).toBe(false)
    expect(isValidDate('15-12-2026')).toBe(false)
  })

  it('valida meses', () => {
    expect(isValidMonth('2026-12')).toBe(true)
    expect(isValidMonth('2026-13')).toBe(false)
    expect(isValidMonth('2026-1')).toBe(false)
  })

  it('calcula el mes anterior cruzando año', () => {
    expect(previousMonth('2026-01')).toBe('2025-12')
    expect(previousMonth('2026-12')).toBe('2026-11')
  })

  it('detecta fechas futuras contra el día de negocio', () => {
    expect(isFutureDate('2026-12-16', '2026-12-15')).toBe(true)
    expect(isFutureDate('2026-12-15', '2026-12-15')).toBe(false)
  })
})
