export const BASIS_POINTS_TOTAL = 10_000

export function sumCents(values: number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

export function allocateIncome(amountCents: number, percentagesBp: number[]): number[] {
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    throw new Error('El monto debe ser un entero positivo en centavos')
  }

  if (percentagesBp.length !== 3) {
    throw new Error('Se requieren exactamente tres porcentajes')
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
  return new Intl.NumberFormat('es-PA', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(cents / 100)
}
