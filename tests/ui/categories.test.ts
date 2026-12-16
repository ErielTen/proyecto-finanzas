import { flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CategoriesPage from '../../app/pages/categories.vue'

const fetchMock = vi.hoisted(() => vi.fn())
mockNuxtImport('$fetch', () => fetchMock)

const categoriesResponse = {
  data: [
    { id: '11111111-1111-4111-8111-111111111111', name: 'Necesidades', position: 1, percentageBp: 5000 },
    { id: '22222222-2222-4222-8222-222222222222', name: 'Gustos', position: 2, percentageBp: 3000 },
    { id: '33333333-3333-4333-8333-333333333333', name: 'Ahorro', position: 3, percentageBp: 2000 },
  ],
  sumPercentageBp: 10000,
}

describe('pantalla categorías (AC-UI-01)', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    fetchMock.mockResolvedValue(categoriesResponse)
  })

  it('muestra 50/30/20 y permite guardar solo con suma exacta', async () => {
    const wrapper = await mountSuspended(CategoriesPage)
    await flushPromises()

    const button = wrapper.get('button[type="submit"]')
    const percentageInputs = wrapper.findAll('input[inputmode="decimal"]')
    expect(percentageInputs.map((input) => (input.element as HTMLInputElement).value)).toEqual(['50', '30', '20'])
    expect(wrapper.text()).toContain('100.00%')
    expect((button.element as HTMLButtonElement).disabled).toBe(false)

    await percentageInputs[0]!.setValue('49.99')
    await flushPromises()

    expect(wrapper.text()).toContain('99.99%')
    expect(wrapper.text()).toContain('Los porcentajes deben sumar exactamente 100.00%')
    expect((button.element as HTMLButtonElement).disabled).toBe(true)
  })
})
