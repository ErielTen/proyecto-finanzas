<script setup lang="ts">
import { formatUsd } from '../../shared/domain/money'

interface CategoryView {
  id: string
  name: string
  position: number
  percentageBp: number
}

interface CategoriesResponse {
  data: CategoryView[]
  sumPercentageBp: number
}

interface Expense {
  id: string
  categoryId: string
  categoryName: string
  amountCents: number
  occurredOn: string
  month: string
  description: string | null
  createdAt: string
  updatedAt: string
}

interface ExpensesResponse {
  month: string
  data: Expense[]
  totals: { amountCents: number }
}

interface EditForm {
  categoryId: string
  amount: string
  occurredOn: string
  description: string
}

const month = ref('')
const categories = ref<CategoryView[]>([])
const categoryError = ref('')
const expenses = ref<Expense[]>([])
const totalCents = ref(0)
const loading = ref(true)
const requestError = ref('')
const createError = ref('')
const actionError = ref('')
const successMessage = ref('')
const creating = ref(false)
const createForm = ref({ categoryId: '', amount: '', occurredOn: '', description: '' })
const editingId = ref<string | null>(null)
const editForm = ref<EditForm>({ categoryId: '', amount: '', occurredOn: '', description: '' })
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

function formatDate(value: string): string {
  const [year, monthPart, day] = value.split('-')
  return year && monthPart && day ? `${day}/${monthPart}/${year}` : value
}

const createAmountCents = computed(() => inputToCents(createForm.value.amount))
const canCreate = computed(
  () =>
    !creating.value &&
    categories.value.length > 0 &&
    createForm.value.categoryId.length > 0 &&
    createAmountCents.value !== null,
)
const editAmountCents = computed(() => inputToCents(editForm.value.amount))
const canSaveEdit = computed(
  () =>
    editingId.value !== null &&
    !savingEdit.value &&
    editForm.value.categoryId.length > 0 &&
    editAmountCents.value !== null,
)

async function loadCategories() {
  categoryError.value = ''
  try {
    const response = await $fetch<CategoriesResponse>('/api/categories')
    categories.value = response.data
    if (
      !createForm.value.categoryId ||
      !response.data.some((category) => category.id === createForm.value.categoryId)
    ) {
      createForm.value.categoryId = response.data[0]?.id ?? ''
    }
  } catch (error) {
    categoryError.value = getApiErrorMessage(error)
  }
}

async function loadExpenses(targetMonth?: string) {
  loading.value = true
  requestError.value = ''
  try {
    const query =
      targetMonth && /^\d{4}-\d{2}$/.test(targetMonth)
        ? `?month=${encodeURIComponent(targetMonth)}`
        : ''
    const response = await $fetch<ExpensesResponse>(`/api/expenses${query}`)
    expenses.value = response.data
    totalCents.value = response.totals.amountCents
    month.value = response.month
  } catch (error) {
    requestError.value = getApiErrorMessage(error)
  } finally {
    loading.value = false
  }
}

function handleMonthChange() {
  void loadExpenses(month.value || undefined)
}

async function createExpense() {
  const amountCents = createAmountCents.value
  if (amountCents === null || !createForm.value.categoryId || creating.value) {
    return
  }

  creating.value = true
  createError.value = ''
  successMessage.value = ''
  try {
    const payload: {
      categoryId: string
      amountCents: number
      occurredOn?: string
      description?: string
    } = {
      categoryId: createForm.value.categoryId,
      amountCents,
    }
    if (createForm.value.occurredOn) {
      payload.occurredOn = createForm.value.occurredOn
    }
    const description = createForm.value.description.trim()
    if (description) {
      payload.description = description
    }

    const created = await $fetch<Expense>('/api/expenses', {
      method: 'POST',
      body: payload,
    })
    createForm.value.amount = ''
    createForm.value.occurredOn = ''
    createForm.value.description = ''
    successMessage.value = 'Gasto registrado'
    await loadExpenses(created.month)
  } catch (error) {
    createError.value = getApiErrorMessage(error)
  } finally {
    creating.value = false
  }
}

function startEdit(expense: Expense) {
  editingId.value = expense.id
  editForm.value = {
    categoryId: expense.categoryId,
    amount: centsToInput(expense.amountCents),
    occurredOn: expense.occurredOn,
    description: expense.description ?? '',
  }
  actionError.value = ''
  successMessage.value = ''
}

function cancelEdit() {
  editingId.value = null
  actionError.value = ''
}

async function saveEdit(expense: Expense) {
  const amountCents = editAmountCents.value
  if (amountCents === null || !editForm.value.categoryId || savingEdit.value) {
    return
  }

  savingEdit.value = true
  actionError.value = ''
  successMessage.value = ''
  try {
    const updated = await $fetch<Expense>(`/api/expenses/${expense.id}`, {
      method: 'PATCH',
      body: {
        categoryId: editForm.value.categoryId,
        amountCents,
        occurredOn: editForm.value.occurredOn,
        description: editForm.value.description.trim() || null,
      },
    })
    editingId.value = null
    successMessage.value = 'Gasto actualizado'
    await loadExpenses(updated.month)
  } catch (error) {
    actionError.value = getApiErrorMessage(error)
  } finally {
    savingEdit.value = false
  }
}

async function removeExpense(expense: Expense) {
  if (deletingId.value) {
    return
  }
  if (
    typeof window !== 'undefined' &&
    !window.confirm(
      `¿Eliminar el gasto de ${formatUsd(expense.amountCents)} en ${expense.categoryName}?`,
    )
  ) {
    return
  }

  deletingId.value = expense.id
  actionError.value = ''
  successMessage.value = ''
  try {
    await $fetch(`/api/expenses/${expense.id}`, { method: 'DELETE' })
    successMessage.value = 'Gasto eliminado'
    await loadExpenses(month.value)
  } catch (error) {
    actionError.value = getApiErrorMessage(error)
  } finally {
    deletingId.value = null
  }
}

onMounted(async () => {
  await loadCategories()
  await loadExpenses()
})
</script>

<template>
  <section class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-sm font-medium uppercase tracking-wide text-amber-700">
          Movimientos
        </p>
        <h1 class="text-3xl font-semibold">Gastos</h1>
        <p class="mt-2 max-w-2xl text-slate-600">
          Registra gastos en una sola categoría. El sobregiro está permitido: si un
          gasto supera el disponible, la categoría queda en negativo sin afectar a
          las demás.
        </p>
      </div>
      <label class="block text-sm font-medium text-slate-700">
        Mes
        <input
          v-model="month"
          type="month"
          class="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-amber-600"
          @change="handleMonthChange"
        >
      </label>
    </div>

    <p v-if="categoryError" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
      No se pudieron cargar las categorías: {{ categoryError }}
    </p>

    <form
      class="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      @submit.prevent="createExpense"
    >
      <h2 class="text-lg font-semibold">Nuevo gasto</h2>
      <div class="grid gap-4 md:grid-cols-[1fr_180px_180px_1fr]">
        <label class="block text-sm font-medium text-slate-700">
          Categoría
          <select
            v-model="createForm.categoryId"
            required
            :disabled="categories.length === 0"
            class="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-amber-600 disabled:bg-slate-100"
          >
            <option v-if="categories.length === 0" value="">Sin categorías</option>
            <option v-for="category in categories" :key="category.id" :value="category.id">
              {{ category.name }}
            </option>
          </select>
        </label>
        <label class="block text-sm font-medium text-slate-700">
          Monto (USD)
          <span class="relative mt-1 block">
            <input
              v-model="createForm.amount"
              type="text"
              inputmode="decimal"
              required
              placeholder="1600.00"
              class="w-full rounded-md border border-slate-300 px-3 py-2 pr-12 text-right text-slate-900 outline-none focus:border-amber-600"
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
            class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-amber-600"
          >
        </label>
        <label class="block text-sm font-medium text-slate-700">
          Descripción (opcional)
          <input
            v-model="createForm.description"
            type="text"
            maxlength="160"
            placeholder="Alquiler"
            class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-amber-600"
          >
        </label>
      </div>
      <p class="text-xs text-slate-500">
        Si dejas la fecha vacía se usa hoy en Panamá. No se permiten fechas futuras ni
        meses cerrados.
      </p>
      <p v-if="createError" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
        {{ createError }}
      </p>
      <button
        type="submit"
        :disabled="!canCreate"
        class="rounded-md bg-amber-700 px-4 py-2 font-medium text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {{ creating ? 'Registrando...' : 'Registrar gasto' }}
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
        <p class="text-sm text-slate-500">Total de gastos</p>
        <p class="text-xl font-semibold text-amber-800">{{ formatUsd(totalCents) }}</p>
      </div>
    </div>

    <p v-if="loading" class="text-slate-600">Cargando gastos...</p>

    <div v-else-if="requestError" class="rounded-md bg-red-50 p-4 text-sm text-red-700">
      <p>{{ requestError }}</p>
      <button
        type="button"
        class="mt-3 rounded-md border border-red-300 px-3 py-1.5 font-medium hover:bg-red-100"
        @click="loadExpenses(month || undefined)"
      >
        Reintentar
      </button>
    </div>

    <p v-else-if="expenses.length === 0" class="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
      No hay gastos registrados en este mes.
    </p>

    <div v-else class="space-y-4">
      <article
        v-for="expense in expenses"
        :key="expense.id"
        class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <template v-if="editingId === expense.id">
          <form class="space-y-4" @submit.prevent="saveEdit(expense)">
            <div class="grid gap-4 md:grid-cols-[1fr_180px_180px_1fr]">
              <label class="block text-sm font-medium text-slate-700">
                Categoría
                <select
                  v-model="editForm.categoryId"
                  required
                  class="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-amber-600"
                >
                  <option v-for="category in categories" :key="category.id" :value="category.id">
                    {{ category.name }}
                  </option>
                </select>
              </label>
              <label class="block text-sm font-medium text-slate-700">
                Monto (USD)
                <input
                  v-model="editForm.amount"
                  type="text"
                  inputmode="decimal"
                  required
                  class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-right text-slate-900 outline-none focus:border-amber-600"
                >
              </label>
              <label class="block text-sm font-medium text-slate-700">
                Fecha
                <input
                  v-model="editForm.occurredOn"
                  type="date"
                  required
                  class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-amber-600"
                >
              </label>
              <label class="block text-sm font-medium text-slate-700">
                Descripción
                <input
                  v-model="editForm.description"
                  type="text"
                  maxlength="160"
                  class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-amber-600"
                >
              </label>
            </div>
            <p class="text-xs text-slate-500">
              Si cambias la categoría, el gasto se descuenta de la nueva y deja de
              afectar a la anterior.
            </p>
            <div class="flex flex-wrap gap-2">
              <button
                type="submit"
                :disabled="!canSaveEdit"
                class="rounded-md bg-amber-700 px-4 py-2 font-medium text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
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
              <p class="text-2xl font-semibold text-amber-800">{{ formatUsd(expense.amountCents) }}</p>
              <p class="mt-1 text-sm text-slate-600">
                {{ expense.categoryName }} · {{ formatDate(expense.occurredOn) }}
                <span v-if="expense.description"> · {{ expense.description }}</span>
              </p>
            </div>
            <div class="flex gap-2">
              <button
                type="button"
                class="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                @click="startEdit(expense)"
              >
                Editar
              </button>
              <button
                type="button"
                :disabled="deletingId === expense.id"
                class="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                @click="removeExpense(expense)"
              >
                {{ deletingId === expense.id ? 'Eliminando...' : 'Eliminar' }}
              </button>
            </div>
          </div>
        </template>
      </article>
    </div>
  </section>
</template>
