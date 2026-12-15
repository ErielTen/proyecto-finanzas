import type { H3Event } from 'h3'
import { getRequestHeader, readBody } from 'h3'
import type { ZodType } from 'zod'
import { badRequest, unsupportedMediaType } from './errors'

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
