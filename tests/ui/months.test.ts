import { flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MonthsPage from '../../app/pages/months.vue'

type FetchOptions = { method?: string; body?: unknown }

const fetchMock = vi.hoisted(() => vi.fn())
mockNuxtImport('$fetch', () => fetchMock)

const monthsResponse = {
  data: [
    {
      month: '2026-12',
      status: 'open',
      closedAt: null,
      debtCents: 0,
      surplusCents: 0,
    },
    {
      month: '2026-11',
      status: 'closed',
      closedAt: '2026-12-01T05:00:00.000Z',
      debtCents: 0,
      surplusCents: 12_500,
    },
  ],
}

function monthDetail(month: string) {
  const isClosed = month === '2026-11'
  return {
    month,
    status: isClosed ? 'closed' : 'open',
    canClose: !isClosed,
    closure: null,
  }
}

function configureFetchMock(): void {
  fetchMock.mockImplementation((url: string, options?: FetchOptions) => {
    if (url === '/api/auth/me') {
      return Promise.resolve({
        user: { id: 'test-user', email: 'test@example.com', createdAt: '2026-01-01T00:00:00.000Z' },
      })
    }
    if (url === '/api/months?limit=12') return Promise.resolve(monthsResponse)
    if (options?.method === 'POST') return Promise.resolve({})

    const selectedMonth = url.split('/').at(-1)
    return Promise.resolve(monthDetail(selectedMonth ?? ''))
  })
}

const originalConfirmDescriptor = Object.getOwnPropertyDescriptor(window, 'confirm')

function stubConfirm(confirmed: boolean) {
  const confirm = vi.fn().mockReturnValue(confirmed)
  Object.defineProperty(window, 'confirm', {
    configurable: true,
    writable: true,
    value: confirm,
  })
  return confirm
}

async function renderMonthsPage() {
  const wrapper = await mountSuspended(MonthsPage)
  await flushPromises()
  return wrapper
}

describe('pantalla de meses (AC-UI-04)', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    configureFetchMock()
  })

  afterEach(() => {
    if (originalConfirmDescriptor) {
      Object.defineProperty(window, 'confirm', originalConfirmDescriptor)
    } else {
      Reflect.deleteProperty(window, 'confirm')
    }
    vi.restoreAllMocks()
  })

  it('carga el listado y selecciona inicialmente el primer mes disponible', async () => {
    const wrapper = await renderMonthsPage()

    expect(fetchMock).toHaveBeenCalledWith('/api/months?limit=12')
    expect(fetchMock).toHaveBeenCalledWith('/api/months/2026-12')
    expect((wrapper.get('input[type="month"]').element as HTMLInputElement).value).toBe('2026-12')
    expect(wrapper.get('article h2').text()).toBe('2026-12')
    expect(wrapper.text()).toContain('Estado: Abierto')
  })

  it('carga el detalle del mes seleccionado', async () => {
    const wrapper = await renderMonthsPage()

    await wrapper.get('input[type="month"]').setValue('2026-11')
    await flushPromises()

    expect(fetchMock).toHaveBeenLastCalledWith('/api/months/2026-11')
    expect(wrapper.get('article h2').text()).toBe('2026-11')
    expect(wrapper.text()).toContain('Estado: Cerrado')
  })

  it('no envía POST al cancelar la confirmación', async () => {
    const confirm = stubConfirm(false)
    const wrapper = await renderMonthsPage()

    await wrapper.get('article button').trigger('click')
    await flushPromises()

    expect(confirm).toHaveBeenCalledOnce()
    expect(confirm.mock.calls[0]?.[0]).toContain('2026-12')
    expect(confirm.mock.calls[0]?.[0]).toContain('se guardarán los balances')
    expect(confirm.mock.calls[0]?.[0]).toContain('inmutable')
    expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false)
  })

  it('envía confirm: true y deshabilita el botón mientras el POST espera', async () => {
    let resolveClose: (() => void) | undefined
    let isClosed = false
    fetchMock.mockImplementation((url: string, options?: FetchOptions) => {
      if (url === '/api/auth/me') {
        return Promise.resolve({
          user: { id: 'test-user', email: 'test@example.com', createdAt: '2026-01-01T00:00:00.000Z' },
        })
      }
      if (url === '/api/months?limit=12') return Promise.resolve(monthsResponse)
      if (options?.method === 'POST') {
        return new Promise<void>((resolve) => {
          resolveClose = () => {
            isClosed = true
            resolve()
          }
        })
      }
      const detail = monthDetail(url.split('/').at(-1) ?? '')
      return Promise.resolve(isClosed ? { ...detail, status: 'closed', canClose: false } : detail)
    })
    stubConfirm(true)
    const wrapper = await renderMonthsPage()
    const closeButton = wrapper.get('article button')

    await closeButton.trigger('click')
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledWith('/api/months/2026-12/close', {
      method: 'POST',
      body: { confirm: true },
    })
    expect((closeButton.element as HTMLButtonElement).disabled).toBe(true)
    expect(closeButton.text()).toBe('Cerrando...')

    resolveClose?.()
    await flushPromises()

    expect(wrapper.text()).toContain('Estado: Cerrado')
    expect(wrapper.find('article button').exists()).toBe(false)
    expect(wrapper.text()).toContain('El mes 2026-12 se cerró correctamente.')
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/months?limit=12')).toHaveLength(2)
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/months/2026-12')).toHaveLength(2)
  })

  it('presenta errores inesperados con el mensaje uniforme de la aplicación', async () => {
    fetchMock.mockImplementation((url: string, options?: FetchOptions) => {
      if (url === '/api/auth/me') {
        return Promise.resolve({
          user: { id: 'test-user', email: 'test@example.com', createdAt: '2026-01-01T00:00:00.000Z' },
        })
      }
      if (url === '/api/months?limit=12') return Promise.resolve(monthsResponse)
      if (options?.method === 'POST') return Promise.reject(new Error('detalle interno'))
      return Promise.resolve(monthDetail(url.split('/').at(-1) ?? ''))
    })
    stubConfirm(true)
    const wrapper = await renderMonthsPage()

    await wrapper.get('article button').trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toBe('No se pudo completar la solicitud')
    expect(wrapper.text()).not.toContain('detalle interno')
  })
})
