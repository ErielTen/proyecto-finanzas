import { flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DashboardPage from '../../app/pages/index.vue'

const fetchMock = vi.hoisted(() => vi.fn())
mockNuxtImport('$fetch', () => fetchMock)

const dashboardResponse = {
  month: '2026-12',
  status: 'open',
  currency: 'USD',
  categories: [{
    categoryId: 'category-1',
    categoryName: 'Necesidades',
    position: 1,
    percentageBp: 5000,
    carryInCents: 0,
    assignedCents: 150_000,
    spentCents: 160_000,
    availableCents: -10_000,
    debtCents: 10_000,
  }],
  totals: {
    carryInCents: 0,
    assignedCents: 150_000,
    spentCents: 160_000,
    availableCents: -10_000,
    debtCents: 10_000,
    surplusCents: 0,
  },
}

describe('pantalla dashboard (AC-UI-02 y AC-UI-03)', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    fetchMock.mockResolvedValue(dashboardResponse)
  })

  it('advierte que la deuda se descuenta del mes siguiente', async () => {
    const wrapper = await mountSuspended(DashboardPage)
    await flushPromises()

    expect(wrapper.text()).toContain('La deuda se descuenta del disponible del mes siguiente')
  })
})
