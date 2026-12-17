export const BASIS_POINTS_TOTAL = 10_000
export const MAX_AMOUNT_CENTS = 9_999_999_999

export interface CategoryCloseValues {
  categoryId: string
  categoryName: string
  percentageBp: number
  carryInCents: number
  assignedCents: number
  spentCents: number
}

export interface CategoryCloseResult extends CategoryCloseValues {
  closingBalanceCents: number
  availableCents: number
  debtCents: number
  surplusCents: number
}

export function calculateCategoryClose(input: CategoryCloseValues): CategoryCloseResult {
  const closingBalanceCents =
    input.carryInCents + input.assignedCents - input.spentCents

  return {
    ...input,
    closingBalanceCents,
    availableCents: closingBalanceCents,
    debtCents: Math.max(0, -closingBalanceCents),
    surplusCents: Math.max(0, closingBalanceCents),
  }
}

export function sumCloseTotals(items: CategoryCloseResult[]) {
  return {
    carryInCents: items.reduce((total, item) => total + item.carryInCents, 0),
    assignedCents: items.reduce((total, item) => total + item.assignedCents, 0),
    spentCents: items.reduce((total, item) => total + item.spentCents, 0),
    availableCents: items.reduce((total, item) => total + item.availableCents, 0),
    debtCents: items.reduce((total, item) => total + item.debtCents, 0),
    surplusCents: items.reduce((total, item) => total + item.surplusCents, 0),
  }
}

export function sumCents(values: number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

export function allocateIncome(amountCents: number, percentagesBp: number[]): number[] {
  if (
    !Number.isSafeInteger(amountCents) ||
    amountCents <= 0 ||
    amountCents > MAX_AMOUNT_CENTS
  ) {
    throw new Error('El monto debe ser un entero positivo dentro del rango permitido')
  }

  if (percentagesBp.length !== 3) {
    throw new Error('Se requieren exactamente tres porcentajes')
  }

  if (
    percentagesBp.some(
      (value) =>
        !Number.isInteger(value) || value < 0 || value > BASIS_POINTS_TOTAL,
    )
  ) {
    throw new Error('Cada porcentaje debe ser un entero entre 0 y 10000 puntos base')
  }

  const totalPercentage = percentagesBp.reduce((total, value) => total + value, 0)
  if (totalPercentage !== BASIS_POINTS_TOTAL) {
    throw new Error('Los porcentajes deben sumar 10000 puntos base')
  }

  const raw = percentagesBp.map((percentage) => {
    const product = amountCents * percentage
    return {
      amount: Math.trunc(product / BASIS_POINTS_TOTAL),
      remainder: product % BASIS_POINTS_TOTAL,
    }
  })

  let remaining = amountCents - raw.reduce((total, item) => total + item.amount, 0)
  const order = raw
    .map((item, index) => ({ index, remainder: item.remainder }))
    .sort((left, right) => right.remainder - left.remainder || left.index - right.index)

  const result = raw.map((item) => item.amount)
  for (const item of order) {
    if (remaining <= 0) break
    result[item.index] = (result[item.index] ?? 0) + 1
    remaining -= 1
  }

  return result
}

export function formatUsd(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const absolute = Math.abs(cents)
  const dollars = Math.trunc(absolute / 100)
  const remainder = absolute % 100
  const formattedDollars = new Intl.NumberFormat('es-PA', {
    maximumFractionDigits: 0,
  }).format(dollars)
  return `${sign}USD\u00A0${formattedDollars}.${String(remainder).padStart(2, '0')}`
}
