import type { H3Event } from 'h3'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import {
  apiHandler,
  badRequest,
  conflict,
  invalidCredentials,
  notFound,
  unauthenticated,
  unprocessable,
} from '../../server/utils/errors'

type ErrorResponse = {
  error: {
    code: string
    message: string
    details?: unknown
  }
}

function fakeEvent(): H3Event {
  return {
    res: { status: 200, statusText: 'OK' },
  } as unknown as H3Event
}

function statusCode(event: H3Event): number {
  return (event as unknown as { res: { status: number } }).res.status
}

describe('contrato de errores de API', () => {
  it('mapea errores de dominio a su código y estado HTTP', async () => {
    const cases = [
      [() => badRequest(), 400, 'BAD_REQUEST'],
      [() => unauthenticated(), 401, 'UNAUTHENTICATED'],
      [() => invalidCredentials(), 401, 'INVALID_CREDENTIALS'],
      [() => notFound(), 404, 'NOT_FOUND'],
      [() => conflict('MONTH_CLOSED', 'El mes está cerrado'), 409, 'MONTH_CLOSED'],
      [() => unprocessable('FUTURE_DATE', 'La fecha es futura'), 422, 'FUTURE_DATE'],
    ] as const

    for (const [factory, status, code] of cases) {
      const event = fakeEvent()
      const response = (await apiHandler(event, () => {
        throw factory()
      })) as ErrorResponse

      expect(statusCode(event)).toBe(status)
      expect(response.error.code).toBe(code)
    }
  })

  it('convierte ZodError en 422 VALIDATION_ERROR con details[].field', async () => {
    const event = fakeEvent()
    const response = (await apiHandler(event, () => {
      z.object({ amountCents: z.number().int().positive() }).parse({ amountCents: -1 })
    })) as ErrorResponse

    expect(statusCode(event)).toBe(422)
    expect(response.error.code).toBe('VALIDATION_ERROR')
    expect(response.error.details).toEqual([
      expect.objectContaining({ field: 'amountCents' }),
    ])
  })

  it('oculta detalles internos en errores 500', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const event = fakeEvent()
    const response = (await apiHandler(event, () => {
      throw new Error('secreto interno')
    })) as ErrorResponse

    expect(statusCode(event)).toBe(500)
    expect(response.error).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Error interno del servidor',
    })
    consoleError.mockRestore()
  })
})
