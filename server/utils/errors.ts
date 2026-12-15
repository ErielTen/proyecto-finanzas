import type { H3Event } from 'h3'
import { setResponseStatus } from 'h3'
import { ZodError } from 'zod'

export class AppError extends Error {
  constructor(
    readonly code: string,
    readonly statusCode: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export function badRequest(message: string, details?: unknown): AppError {
  return new AppError('VALIDATION_ERROR', 400, message, details)
}

export function unauthorized(message = 'Debes iniciar sesión'): AppError {
  return new AppError('UNAUTHORIZED', 401, message)
}

export function forbidden(message = 'No tienes permiso para esta acción'): AppError {
  return new AppError('FORBIDDEN', 403, message)
}

export function notFound(message = 'Recurso no encontrado'): AppError {
  return new AppError('NOT_FOUND', 404, message)
}

export function conflict(code: string, message: string, details?: unknown): AppError {
  return new AppError(code, 409, message, details)
}

function zodDetails(error: ZodError): unknown {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }))
}

export async function apiHandler<T>(
  event: H3Event,
  handler: () => T | Promise<T>,
): Promise<T | { error: { code: string; message: string; details?: unknown } }> {
  try {
    return await handler()
  } catch (error) {
    if (error instanceof AppError) {
      setResponseStatus(event, error.statusCode)
      return {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details === undefined ? {} : { details: error.details }),
        },
      }
    }

    if (error instanceof ZodError) {
      setResponseStatus(event, 400)
      return {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Datos inválidos',
          details: zodDetails(error),
        },
      }
    }

    console.error('api_error', {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message : 'Error desconocido',
    })
    setResponseStatus(event, 500)
    return {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Error interno del servidor',
      },
    }
  }
}
