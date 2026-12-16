<script setup lang="ts">
import { formatUsd } from '../../shared/domain/money'

interface MonthListItem {
  month: string
  status: 'open' | 'closed'
  closedAt: string | null
  debtCents: number
  surplusCents: number
}

interface MonthListResponse {
  data: MonthListItem[]
}

interface ClosureCategory {
  categoryId: string
  categoryName: string
  percentageBp: number
  carryInCents: number
  assignedCents: number
  spentCents: number
  availableCents: number
  debtCents: number
}

interface Closure {
  month: string
  status: 'closed'
  closedAt: string
  categories: ClosureCategory[]
  totals: {
    carryInCents: number
    assignedCents: number
    spentCents: number
    availableCents: number
    debtCents: number
    surplusCents: number
  }
}

interface MonthDetail {
  month: string
  status: 'open' | 'closed'
  canClose: boolean
  closure: Closure | null
}

const month = ref('')
const months = ref<MonthListItem[]>([])
const monthDetail = ref<MonthDetail | null>(null)
const loading = ref(false)
const closing = ref(false)
const requestError = ref('')
const successMessage = ref('')

async function fetchMonths(): Promise<MonthListItem[]> {
  const response = await $fetch<MonthListResponse>('/api/months?limit=12')
  months.value = response.data
  return response.data
}

async function fetchMonthDetail(targetMonth: string): Promise<void> {
  const response = await $fetch<MonthDetail>(`/api/months/${targetMonth}`)
  monthDetail.value = response
  month.value = response.month
}

async function loadInitialMonths(): Promise<void> {
  loading.value = true
  requestError.value = ''
  try {
    const availableMonths = await fetchMonths()
    const initialMonth = availableMonths[0]?.month
    if (initialMonth) {
      await fetchMonthDetail(initialMonth)
    }
  } catch (error) {
    requestError.value = getApiErrorMessage(error)
  } finally {
    loading.value = false
  }
}

async function handleMonthChange(): Promise<void> {
  if (!month.value) {
    monthDetail.value = null
    return
  }

  loading.value = true
  requestError.value = ''
  successMessage.value = ''
  try {
    await fetchMonthDetail(month.value)
  } catch (error) {
    monthDetail.value = null
    requestError.value = getApiErrorMessage(error)
  } finally {
    loading.value = false
  }
}

async function closeSelectedMonth(): Promise<void> {
  const selectedMonth = month.value
  if (
    !selectedMonth ||
    !monthDetail.value?.canClose ||
    closing.value ||
    typeof window === 'undefined'
  ) {
    return
  }

  const confirmed = window.confirm(
    `Al cerrar ${selectedMonth}, se guardarán los balances de sus categorías y el mes quedará cerrado e inmutable. No podrás registrar más movimientos en este mes. ¿Continuar?`,
  )
  if (!confirmed) return

  closing.value = true
  requestError.value = ''
  successMessage.value = ''
  try {
    await $fetch<Closure>(`/api/months/${selectedMonth}/close`, {
      method: 'POST',
      body: { confirm: true },
    })
    await fetchMonths()
    await fetchMonthDetail(selectedMonth)
    successMessage.value = `El mes ${selectedMonth} se cerró correctamente.`
  } catch (error) {
    requestError.value = getApiErrorMessage(error)
  } finally {
    closing.value = false
  }
}

onMounted(loadInitialMonths)
</script>

<template>
  <section class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-sm font-medium uppercase tracking-wide text-emerald-700">
          Cierres
        </p>
        <h1 class="text-3xl font-semibold">Meses</h1>
        <p class="mt-2 max-w-2xl text-slate-600">
          Revisa los meses y sus balances. El cierre es manual y requiere confirmación.
        </p>
      </div>
      <label class="block text-sm font-medium text-slate-700">
        Mes
        <input
          v-model="month"
          type="month"
          list="available-months"
          class="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-emerald-600"
          @change="handleMonthChange"
        >
        <datalist id="available-months">
          <option v-for="item in months" :key="item.month" :value="item.month">
            {{ item.status === 'closed' ? 'Cerrado' : 'Abierto' }}
          </option>
        </datalist>
      </label>
    </div>

    <div v-if="months.length > 0" class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 class="text-lg font-semibold">Meses recientes</h2>
      <ul class="mt-3 flex flex-wrap gap-2">
        <li v-for="item in months" :key="item.month">
          <button
            type="button"
            :aria-pressed="month === item.month"
            class="rounded-md border px-3 py-2 text-sm hover:bg-slate-50"
            :class="month === item.month ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-slate-300 text-slate-700'"
            @click="month = item.month; handleMonthChange()"
          >
            {{ item.month }} · {{ item.status === 'closed' ? 'Cerrado' : 'Abierto' }}
          </button>
        </li>
      </ul>
    </div>

    <p v-if="requestError" role="alert" class="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
      {{ requestError }}
    </p>
    <p v-if="successMessage" role="status" class="rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
      {{ successMessage }}
    </p>

    <p v-if="loading" class="text-slate-600">Cargando mes...</p>

    <article
      v-else-if="monthDetail"
      class="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 class="text-xl font-semibold">{{ monthDetail.month }}</h2>
          <p class="mt-1 text-sm text-slate-600">
            Estado: {{ monthDetail.status === 'closed' ? 'Cerrado' : 'Abierto' }}
            <span v-if="monthDetail.closure">· Cerrado el {{ monthDetail.closure.closedAt }}</span>
          </p>
        </div>
        <button
          v-if="monthDetail.status === 'open'"
          type="button"
          :disabled="closing || loading || !monthDetail.canClose"
          class="rounded-md bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          @click="closeSelectedMonth"
        >
          {{ closing ? 'Cerrando...' : 'Cerrar mes' }}
        </button>
      </div>

      <p v-if="monthDetail.status === 'open' && !monthDetail.canClose" class="rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">
        No se puede cerrar: hay un mes anterior con movimientos pendiente de cierre.
      </p>

      <template v-if="monthDetail.closure">
        <div class="overflow-x-auto">
          <table class="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr class="border-b border-slate-200 text-slate-500">
                <th scope="col" class="px-3 py-3 font-medium">Categoría</th>
                <th scope="col" class="px-3 py-3 font-medium">Arrastre</th>
                <th scope="col" class="px-3 py-3 font-medium">Asignado</th>
                <th scope="col" class="px-3 py-3 font-medium">Gastado</th>
                <th scope="col" class="px-3 py-3 font-medium">Disponible</th>
                <th scope="col" class="px-3 py-3 font-medium">Deuda</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="category in monthDetail.closure.categories"
                :key="category.categoryId"
                class="border-b border-slate-100 last:border-0"
              >
                <th scope="row" class="px-3 py-3 font-medium text-slate-900">
                  {{ category.categoryName }}
                </th>
                <td class="px-3 py-3 text-slate-700">{{ formatUsd(category.carryInCents) }}</td>
                <td class="px-3 py-3 text-slate-700">{{ formatUsd(category.assignedCents) }}</td>
                <td class="px-3 py-3 text-slate-700">{{ formatUsd(category.spentCents) }}</td>
                <td class="px-3 py-3 font-medium" :class="category.availableCents < 0 ? 'text-red-700' : 'text-slate-900'">
                  {{ formatUsd(category.availableCents) }}
                </td>
                <td class="px-3 py-3 font-medium text-red-700">{{ formatUsd(category.debtCents) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div class="rounded-lg bg-slate-50 px-4 py-3">
            <dt class="text-sm text-slate-600">Arrastre total</dt>
            <dd class="mt-1 font-semibold">{{ formatUsd(monthDetail.closure.totals.carryInCents) }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 px-4 py-3">
            <dt class="text-sm text-slate-600">Asignado total</dt>
            <dd class="mt-1 font-semibold">{{ formatUsd(monthDetail.closure.totals.assignedCents) }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 px-4 py-3">
            <dt class="text-sm text-slate-600">Gastado total</dt>
            <dd class="mt-1 font-semibold">{{ formatUsd(monthDetail.closure.totals.spentCents) }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 px-4 py-3">
            <dt class="text-sm text-slate-600">Disponible total</dt>
            <dd class="mt-1 font-semibold">{{ formatUsd(monthDetail.closure.totals.availableCents) }}</dd>
          </div>
          <div class="rounded-lg bg-red-50 px-4 py-3">
            <dt class="text-sm text-red-700">Deuda total (sin netear)</dt>
            <dd class="mt-1 font-semibold text-red-800">{{ formatUsd(monthDetail.closure.totals.debtCents) }}</dd>
          </div>
          <div class="rounded-lg bg-emerald-50 px-4 py-3">
            <dt class="text-sm text-emerald-700">Sobrante total (sin netear)</dt>
            <dd class="mt-1 font-semibold text-emerald-800">{{ formatUsd(monthDetail.closure.totals.surplusCents) }}</dd>
          </div>
        </dl>
      </template>

      <p v-else-if="monthDetail.status === 'open'" class="text-sm text-slate-600">
        Este mes todavía no tiene un cierre guardado.
      </p>
    </article>

    <p v-else-if="!requestError && !loading" class="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
      Selecciona un mes para consultar su estado.
    </p>
  </section>
</template>
