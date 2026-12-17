import type { H3Event } from 'h3'
import { getQuery, getRequestHeader, getRouterParam, readBody } from 'h3'
import { z, type ZodType } from 'zod'
import { isValidMonth, toMonthInPanama } from '../../shared/domain/dates'
import { badRequest, unsupportedMediaType } from './errors'

const uuidSchema = z.string().uuid()

export function assertJsonContentType(event: H3Event): void {
  const contentType = getRequestHeader(event, 'content-type') ?? ''
  if (!contentType.toLowerCase().startsWith('application/json')) {
    throw unsupportedMediaType()
  }
}

export async function readJsonBody<T>(event: H3Event, schema: ZodType<T>): Promise<T> {
  assertJsonContentType(event)

  let body: unknown
  try {
    body = await readBody(event)
  } catch {
    throw badRequest('JSON malformado')
  }

  return schema.parse(body)
}

export function parseUuidParam(
  event: H3Event,
  name = 'id',
  message = 'ID inválido',
): string {
  const value = getRouterParam(event, name)
  if (!value || !uuidSchema.safeParse(value).success) {
    throw badRequest(message)
  }
  return value
}

export function parseMonthQuery(event: H3Event): string {
  const value = getQuery(event).month
  if (value === undefined) {
    return toMonthInPanama()
  }
  if (typeof value !== 'string' || !isValidMonth(value)) {
    throw badRequest('Mes inválido')
  }
  return value
}
