export const PANAMA_TIME_ZONE = 'America/Panama'

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const MONTH_PATTERN = /^\d{4}-\d{2}$/

function partsInPanama(date: Date): Record<string, string> {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: PANAMA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })

  return Object.fromEntries(
    formatter
      .formatToParts(date)
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  )
}

export function toDateInPanama(date = new Date()): string {
  const parts = partsInPanama(date)
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function toMonthInPanama(date = new Date()): string {
  return toDateInPanama(date).slice(0, 7)
}

export function isValidDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const parsed = new Date(Date.UTC(year, month - 1, day))
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  )
}

export function isValidMonth(value: string): boolean {
  if (!MONTH_PATTERN.test(value)) return false
  const year = Number(value.slice(0, 4))
  const month = Number(value.slice(5, 7))
  return year >= 1 && month >= 1 && month <= 12
}

export function monthFromDate(value: string): string {
  return value.slice(0, 7)
}

export function compareMonths(left: string, right: string): number {
  return left.localeCompare(right)
}

export function previousMonth(value: string): string {
  const year = Number(value.slice(0, 4))
  const month = Number(value.slice(5, 7))
  const date = new Date(Date.UTC(year, month - 2, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

export function isFutureDate(value: string, today = toDateInPanama()): boolean {
  return value > today
}

export function isFutureMonth(value: string, currentMonth = toMonthInPanama()): boolean {
  return value > currentMonth
}

export function nowIso(): string {
  return new Date().toISOString()
}
