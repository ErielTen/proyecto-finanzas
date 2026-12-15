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

export function badRequest(message = 'Solicitud inválida', details?: unknown): AppError {
  return new AppError('BAD_REQUEST', 400, message, details)
}

export function unauthenticated(message = 'Debes iniciar sesión'): AppError {
  return new AppError('UNAUTHENTICATED', 401, message)
}

export function invalidCredentials(): AppError {
  return new AppError('INVALID_CREDENTIALS', 401, 'Email o contraseña incorrectos')
}

export function notFound(message = 'Recurso no encontrado'): AppError {
  return new AppError('NOT_FOUND', 404, message)
}

export function conflict(code: string, message: string, details?: unknown): AppError {
  return new AppError(code, 409, message, details)
}

export function unprocessable(code: string, message: string, details?: unknown): AppError {
  return new AppError(code, 422, message, details)
}

export function unsupportedMediaType(
  message = 'El contenido debe ser application/json',
): AppError {
  return new AppError('UNSUPPORTED_MEDIA_TYPE', 415, message)
}

function zodDetails(error: ZodError): unknown {
  return error.issues.map((issue) => ({
    field: issue.path.join('.'),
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
      setResponseStatus(event, 422)
      return {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Los datos enviados no son válidos',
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
