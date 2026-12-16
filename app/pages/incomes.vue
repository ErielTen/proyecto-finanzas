<script setup lang="ts">
import { formatUsd } from '../../shared/domain/money'

interface IncomeAllocation {
  categoryId: string
  categoryName: string
  percentageBp: number
  amountCents: number
}

interface Income {
  id: string
  amountCents: number
  occurredOn: string
  month: string
  description: string | null
  allocations: IncomeAllocation[]
  createdAt: string
  updatedAt: string
}

interface IncomesResponse {
  month: string
  data: Income[]
  totals: { amountCents: number }
}

interface EditForm {
  amount: string
  occurredOn: string
  description: string
}

const month = ref('')
const incomes = ref<Income[]>([])
const totalCents = ref(0)
const loading = ref(true)
const requestError = ref('')
const createError = ref('')
const actionError = ref('')
const successMessage = ref('')
const creating = ref(false)
const createForm = ref({ amount: '', occurredOn: '', description: '' })
const editingId = ref<string | null>(null)
const editForm = ref<EditForm>({ amount: '', occurredOn: '', description: '' })
const savingEdit = ref(false)
const deletingId = ref<string | null>(null)

const MAX_CENTS = 9_999_999_999

function centsToInput(cents: number): string {
  const whole = Math.trunc(cents / 100)
  const fraction = cents % 100
  return `${whole}.${String(fraction).padStart(2, '0')}`
}

function inputToCents(value: string): number | null {
  const normalized = value.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null
  }

  const [wholePart, fractionPart = ''] = normalized.split('.')
  const whole = Number(wholePart)
  if (!Number.isSafeInteger(whole) || whole > 99_999_999) {
    return null
  }

  const fraction = Number(fractionPart.padEnd(2, '0'))
  const cents = whole * 100 + fraction
  return cents >= 1 && cents <= MAX_CENTS ? cents : null
}

function formatPercentageBp(percentageBp: number): string {
  const whole = Math.trunc(percentageBp / 100)
  const fraction = percentageBp % 100
  return `${whole}.${String(fraction).padStart(2, '0')}%`
}

function formatDate(value: string): string {
  const [year, monthPart, day] = value.split('-')
  return year && monthPart && day ? `${day}/${monthPart}/${year}` : value
}

const createAmountCents = computed(() => inputToCents(createForm.value.amount))
const canCreate = computed(() => !creating.value && createAmountCents.value !== null)
const editAmountCents = computed(() => inputToCents(editForm.value.amount))
const canSaveEdit = computed(
  () => editingId.value !== null && !savingEdit.value && editAmountCents.value !== null,
)

async function loadIncomes(targetMonth?: string) {
  loading.value = true
  requestError.value = ''
  try {
    const query =
      targetMonth && /^\d{4}-\d{2}$/.test(targetMonth)
        ? `?month=${encodeURIComponent(targetMonth)}`
        : ''
    const response = await $fetch<IncomesResponse>(`/api/incomes${query}`)
    incomes.value = response.data
    totalCents.value = response.totals.amountCents
    month.value = response.month
  } catch (error) {
    requestError.value = getApiErrorMessage(error)
  } finally {
    loading.value = false
  }
}

function handleMonthChange() {
  void loadIncomes(month.value || undefined)
}

async function createIncome() {
  const amountCents = createAmountCents.value
  if (amountCents === null || creating.value) {
    return
  }

  creating.value = true
  createError.value = ''
  successMessage.value = ''
  try {
    const payload: { amountCents: number; occurredOn?: string; description?: string } = {
      amountCents,
    }
    if (createForm.value.occurredOn) {
      payload.occurredOn = createForm.value.occurredOn
    }
    const description = createForm.value.description.trim()
    if (description) {
      payload.description = description
    }

    const created = await $fetch<Income>('/api/incomes', {
      method: 'POST',
      body: payload,
    })
    createForm.value = { amount: '', occurredOn: '', description: '' }
    successMessage.value = 'Ingreso registrado'
    await loadIncomes(created.month)
  } catch (error) {
    createError.value = getApiErrorMessage(error)
  } finally {
    creating.value = false
  }
}

function startEdit(income: Income) {
  editingId.value = income.id
  editForm.value = {
    amount: centsToInput(income.amountCents),
    occurredOn: income.occurredOn,
    description: income.description ?? '',
  }
  actionError.value = ''
  successMessage.value = ''
}

function cancelEdit() {
  editingId.value = null
  actionError.value = ''
}

async function saveEdit(income: Income) {
  const amountCents = editAmountCents.value
  if (amountCents === null || savingEdit.value) {
    return
  }

  savingEdit.value = true
  actionError.value = ''
  successMessage.value = ''
  try {
    const updated = await $fetch<Income>(`/api/incomes/${income.id}`, {
      method: 'PATCH',
      body: {
        amountCents,
        occurredOn: editForm.value.occurredOn,
        description: editForm.value.description.trim() || null,
      },
    })
    editingId.value = null
    successMessage.value = 'Ingreso actualizado'
    await loadIncomes(updated.month)
  } catch (error) {
    actionError.value = getApiErrorMessage(error)
  } finally {
    savingEdit.value = false
  }
}

async function removeIncome(income: Income) {
  if (deletingId.value) {
    return
  }
  if (
    typeof window !== 'undefined' &&
    !window.confirm(`¿Eliminar el ingreso de ${formatUsd(income.amountCents)}?`)
  ) {
    return
  }

  deletingId.value = income.id
  actionError.value = ''
  successMessage.value = ''
  try {
    await $fetch(`/api/incomes/${income.id}`, { method: 'DELETE' })
    successMessage.value = 'Ingreso eliminado'
    await loadIncomes(month.value)
  } catch (error) {
    actionError.value = getApiErrorMessage(error)
  } finally {
    deletingId.value = null
  }
}

onMounted(() => loadIncomes())
</script>

<template>
  <section class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-sm font-medium uppercase tracking-wide text-emerald-700">
          Movimientos
        </p>
        <h1 class="text-3xl font-semibold">Ingresos</h1>
        <p class="mt-2 max-w-2xl text-slate-600">
          Registra cada ingreso y revisa cómo se reparte entre tus tres categorías.
          El reparto usa los porcentajes vigentes al crear el ingreso.
        </p>
      </div>
      <label class="block text-sm font-medium text-slate-700">
        Mes
        <input
          v-model="month"
          type="month"
          class="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-emerald-600"
          @change="handleMonthChange"
        >
      </label>
    </div>

    <form
      class="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      @submit.prevent="createIncome"
    >
      <h2 class="text-lg font-semibold">Nuevo ingreso</h2>
      <div class="grid gap-4 md:grid-cols-[180px_180px_1fr]">
        <label class="block text-sm font-medium text-slate-700">
          Monto (USD)
          <span class="relative mt-1 block">
            <input
              v-model="createForm.amount"
              type="text"
              inputmode="decimal"
              required
              placeholder="3000.00"
              class="w-full rounded-md border border-slate-300 px-3 py-2 pr-12 text-right text-slate-900 outline-none focus:border-emerald-600"
            >
            <span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-500">
              USD
            </span>
          </span>
        </label>
        <label class="block text-sm font-medium text-slate-700">
          Fecha
          <input
            v-model="createForm.occurredOn"
            type="date"
            class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600"
          >
        </label>
        <label class="block text-sm font-medium text-slate-700">
          Descripción (opcional)
          <input
            v-model="createForm.description"
            type="text"
            maxlength="160"
            placeholder="Salario"
            class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600"
          >
        </label>
      </div>
      <p class="text-xs text-slate-500">
        Si dejas la fecha vacía se usa hoy en Panamá. No se permiten fechas futuras ni meses cerrados.
      </p>
      <p v-if="createError" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
        {{ createError }}
      </p>
      <button
        type="submit"
        :disabled="!canCreate"
        class="rounded-md bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {{ creating ? 'Registrando...' : 'Registrar ingreso' }}
      </button>
    </form>

    <p v-if="successMessage" class="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
      {{ successMessage }}
    </p>
    <p v-if="actionError" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
      {{ actionError }}
    </p>

    <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4">
      <div>
        <p class="text-sm text-slate-500">Mes seleccionado</p>
        <p class="text-lg font-semibold">{{ month || '—' }}</p>
      </div>
      <div class="text-right">
        <p class="text-sm text-slate-500">Total de ingresos</p>
        <p class="text-xl font-semibold text-emerald-800">{{ formatUsd(totalCents) }}</p>
      </div>
    </div>

    <p v-if="loading" class="text-slate-600">Cargando ingresos...</p>

    <div v-else-if="requestError" class="rounded-md bg-red-50 p-4 text-sm text-red-700">
      <p>{{ requestError }}</p>
      <button
        type="button"
        class="mt-3 rounded-md border border-red-300 px-3 py-1.5 font-medium hover:bg-red-100"
        @click="loadIncomes(month || undefined)"
      >
        Reintentar
      </button>
    </div>

    <p v-else-if="incomes.length === 0" class="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
      No hay ingresos registrados en este mes.
    </p>

    <div v-else class="space-y-4">
      <article
        v-for="income in incomes"
        :key="income.id"
        class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <template v-if="editingId === income.id">
          <form class="space-y-4" @submit.prevent="saveEdit(income)">
            <div class="grid gap-4 md:grid-cols-[180px_180px_1fr]">
              <label class="block text-sm font-medium text-slate-700">
                Monto (USD)
                <input
                  v-model="editForm.amount"
                  type="text"
                  inputmode="decimal"
                  required
                  class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-right text-slate-900 outline-none focus:border-emerald-600"
                >
              </label>
              <label class="block text-sm font-medium text-slate-700">
                Fecha
                <input
                  v-model="editForm.occurredOn"
                  type="date"
                  required
                  class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600"
                >
              </label>
              <label class="block text-sm font-medium text-slate-700">
                Descripción
                <input
                  v-model="editForm.description"
                  type="text"
                  maxlength="160"
                  class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600"
                >
              </label>
            </div>
            <p class="text-xs text-slate-500">
              Si cambias el monto se recalcula con los porcentajes guardados de este ingreso.
            </p>
            <div class="flex flex-wrap gap-2">
              <button
                type="submit"
                :disabled="!canSaveEdit"
                class="rounded-md bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {{ savingEdit ? 'Guardando...' : 'Guardar cambios' }}
              </button>
              <button
                type="button"
                class="rounded-md border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-100"
                @click="cancelEdit"
              >
                Cancelar
              </button>
            </div>
          </form>
        </template>

        <template v-else>
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p class="text-2xl font-semibold text-emerald-800">{{ formatUsd(income.amountCents) }}</p>
              <p class="mt-1 text-sm text-slate-600">
                {{ formatDate(income.occurredOn) }}
                <span v-if="income.description"> · {{ income.description }}</span>
              </p>
            </div>
            <div class="flex gap-2">
              <button
                type="button"
                class="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                @click="startEdit(income)"
              >
                Editar
              </button>
              <button
                type="button"
                :disabled="deletingId === income.id"
                class="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                @click="removeIncome(income)"
              >
                {{ deletingId === income.id ? 'Eliminando...' : 'Eliminar' }}
              </button>
            </div>
          </div>

          <div class="mt-4 grid gap-3 sm:grid-cols-3">
            <div
              v-for="allocation in income.allocations"
              :key="allocation.categoryId"
              class="rounded-lg bg-slate-50 px-4 py-3"
            >
              <p class="text-sm font-medium text-slate-600">
                {{ allocation.categoryName }}
                <span class="text-slate-400">({{ formatPercentageBp(allocation.percentageBp) }})</span>
              </p>
              <p class="mt-1 font-semibold text-slate-900">{{ formatUsd(allocation.amountCents) }}</p>
            </div>
          </div>
        </template>
      </article>
    </div>
  </section>
</template>
