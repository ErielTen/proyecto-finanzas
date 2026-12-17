<script setup lang="ts">
import { formatUsd } from '../../shared/domain/money'

interface DashboardCategory {
  categoryId: string
  categoryName: string
  position: number
  percentageBp: number
  carryInCents: number
  assignedCents: number
  spentCents: number
  availableCents: number
  debtCents: number
}

interface DashboardView {
  month: string
  status: 'open' | 'closed'
  currency: 'USD'
  categories: DashboardCategory[]
  totals: {
    carryInCents: number
    assignedCents: number
    spentCents: number
    availableCents: number
    debtCents: number
    surplusCents: number
  }
}

const month = ref('')
const dashboard = ref<DashboardView | null>(null)
const loading = ref(true)
const errorMessage = ref('')

async function loadDashboard(targetMonth?: string) {
  loading.value = true
  errorMessage.value = ''
  try {
    const query = targetMonth ? `?month=${encodeURIComponent(targetMonth)}` : ''
    dashboard.value = await $fetch<DashboardView>(`/api/dashboard${query}`)
    month.value = dashboard.value.month
  } catch (error) {
    dashboard.value = null
    errorMessage.value = getApiErrorMessage(error)
  } finally {
    loading.value = false
  }
}

onMounted(() => loadDashboard())
</script>

<template>
  <section class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-sm font-medium uppercase tracking-wide text-emerald-700">
          Resumen mensual
        </p>
        <h1 class="text-3xl font-semibold">Dashboard</h1>
      </div>
      <label class="block text-sm font-medium text-slate-700">
        Mes
        <input
          v-model="month"
          type="month"
          class="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-emerald-600"
          @change="loadDashboard(month || undefined)"
        >
      </label>
    </div>

    <p v-if="loading" class="text-slate-600">Cargando dashboard...</p>

    <p v-else-if="errorMessage" role="alert" class="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
      {{ errorMessage }}
    </p>

    <template v-else-if="dashboard">
      <div class="grid gap-4 sm:grid-cols-3">
        <article class="rounded-xl border border-slate-200 bg-white p-5">
          <p class="text-sm text-slate-500">Asignado</p>
          <p class="mt-1 text-2xl font-semibold">{{ formatUsd(dashboard.totals.assignedCents) }}</p>
        </article>
        <article class="rounded-xl border border-slate-200 bg-white p-5">
          <p class="text-sm text-slate-500">Gastado</p>
          <p class="mt-1 text-2xl font-semibold">{{ formatUsd(dashboard.totals.spentCents) }}</p>
        </article>
        <article class="rounded-xl border border-slate-200 bg-white p-5">
          <p class="text-sm text-slate-500">Disponible</p>
          <p class="mt-1 text-2xl font-semibold" :class="dashboard.totals.availableCents < 0 ? 'text-red-700' : 'text-emerald-800'">
            {{ formatUsd(dashboard.totals.availableCents) }}
          </p>
        </article>
      </div>

      <div class="grid gap-4 sm:grid-cols-3">
        <article class="rounded-xl border border-slate-200 bg-white p-5">
          <p class="text-sm text-slate-500">Arrastre</p>
          <p class="mt-1 text-xl font-semibold">{{ formatUsd(dashboard.totals.carryInCents) }}</p>
        </article>
        <article class="rounded-xl border border-slate-200 bg-white p-5">
          <p class="text-sm text-slate-500">Deuda total</p>
          <p class="mt-1 text-xl font-semibold text-red-700">{{ formatUsd(dashboard.totals.debtCents) }}</p>
        </article>
        <article class="rounded-xl border border-slate-200 bg-white p-5">
          <p class="text-sm text-slate-500">Sobrante total</p>
          <p class="mt-1 text-xl font-semibold text-emerald-800">{{ formatUsd(dashboard.totals.surplusCents) }}</p>
        </article>
      </div>

      <p
        v-if="dashboard.totals.debtCents > 0"
        class="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        role="status"
      >
        La deuda se descuenta del disponible del mes siguiente, por categoría.
      </p>

      <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table class="w-full text-left text-sm">
          <thead class="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th class="px-4 py-3">Categoría</th>
              <th class="px-4 py-3 text-right">Arrastre</th>
              <th class="px-4 py-3 text-right">Asignado</th>
              <th class="px-4 py-3 text-right">Gastado</th>
              <th class="px-4 py-3 text-right">Disponible</th>
              <th class="px-4 py-3 text-right">Deuda</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="category in dashboard.categories" :key="category.categoryId" class="border-b border-slate-100 last:border-0">
              <td class="px-4 py-3 font-medium">{{ category.categoryName }}</td>
              <td class="px-4 py-3 text-right">{{ formatUsd(category.carryInCents) }}</td>
              <td class="px-4 py-3 text-right">{{ formatUsd(category.assignedCents) }}</td>
              <td class="px-4 py-3 text-right">{{ formatUsd(category.spentCents) }}</td>
              <td class="px-4 py-3 text-right font-semibold" :class="category.availableCents < 0 ? 'text-red-700' : 'text-emerald-800'">
                {{ formatUsd(category.availableCents) }}
              </td>
              <td class="px-4 py-3 text-right text-red-700">{{ formatUsd(category.debtCents) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p class="text-sm text-slate-500">
        Estado: {{ dashboard.status === 'closed' ? 'Mes cerrado' : 'Mes abierto' }}
      </p>
    </template>
  </section>
</template>
