export function getApiErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: { error?: { message?: string } } }).data
    if (data?.error?.message) {
      return data.error.message
    }
  }

  return 'No se pudo completar la solicitud'
}
