<script setup lang="ts">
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

interface CategoryForm {
  id: string
  name: string
  position: number
  percentage: string
}

const form = ref<CategoryForm[]>([])
const loading = ref(true)
const saving = ref(false)
const loadError = ref('')
const saveError = ref('')
const successMessage = ref('')

function bpToInput(percentageBp: number): string {
  const whole = Math.trunc(percentageBp / 100)
  const fraction = percentageBp % 100
  return fraction === 0 ? String(whole) : `${whole}.${String(fraction).padStart(2, '0')}`
}

function inputToBp(value: string): number | null {
  const normalized = value.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null
  }

  const [wholePart, fractionPart = ''] = normalized.split('.')
  const whole = Number(wholePart)
  if (!Number.isSafeInteger(whole) || whole > 100) {
    return null
  }

  const fraction = Number(fractionPart.padEnd(2, '0'))
  const percentageBp = whole * 100 + fraction
  return percentageBp >= 0 && percentageBp <= 10_000 ? percentageBp : null
}

function formatPercentageBp(percentageBp: number): string {
  const whole = Math.trunc(percentageBp / 100)
  const fraction = percentageBp % 100
  return `${whole}.${String(fraction).padStart(2, '0')}%`
}

function applyResponse(response: CategoriesResponse) {
  form.value = response.data.map((category) => ({
    id: category.id,
    name: category.name,
    position: category.position,
    percentage: bpToInput(category.percentageBp),
  }))
}

async function loadCategories() {
  loading.value = true
  loadError.value = ''
  try {
    applyResponse(await $fetch<CategoriesResponse>('/api/categories'))
  } catch (error) {
    loadError.value = getApiErrorMessage(error)
  } finally {
    loading.value = false
  }
}

const parsedPercentages = computed(() => form.value.map((item) => inputToBp(item.percentage)))
const sumBp = computed<number | null>(() => {
  const values = parsedPercentages.value
  if (values.some((value) => value === null)) {
    return null
  }
  return (values as number[]).reduce((total, value) => total + value, 0)
})
const sumLabel = computed(() => (sumBp.value === null ? 'Inválido' : formatPercentageBp(sumBp.value)))
const namesValid = computed(() => {
  const names = form.value.map((item) => item.name.trim())
  return (
    names.every((name) => name.length >= 1 && name.length <= 40) &&
    new Set(names.map((name) => name.toLowerCase())).size === names.length
  )
})
const canSave = computed(
  () => !saving.value && sumBp.value === 10_000 && namesValid.value && form.value.length === 3,
)

async function saveCategories() {
  if (!canSave.value) {
    return
  }

  saving.value = true
  saveError.value = ''
  successMessage.value = ''
  try {
    const response = await $fetch<CategoriesResponse>('/api/categories', {
      method: 'PUT',
      body: {
        categories: form.value.map((item) => ({
          id: item.id,
          name: item.name.trim(),
          percentageBp: inputToBp(item.percentage) ?? 0,
        })),
      },
    })
    applyResponse(response)
    successMessage.value = 'Categorías y porcentajes guardados'
  } catch (error) {
    saveError.value = getApiErrorMessage(error)
  } finally {
    saving.value = false
  }
}

onMounted(loadCategories)
</script>

<template>
  <section class="max-w-3xl space-y-6">
    <div>
      <p class="text-sm font-medium uppercase tracking-wide text-emerald-700">
        Configuración
      </p>
      <h1 class="text-3xl font-semibold">Categorías y porcentajes</h1>
      <p class="mt-2 text-slate-600">
        Edita los nombres y define cómo se repartirán los ingresos nuevos. Los
        ingresos existentes conservan su reparto original.
      </p>
    </div>

    <p v-if="loading" class="text-slate-600">Cargando categorías...</p>

    <div v-else-if="loadError" class="rounded-md bg-red-50 p-4 text-sm text-red-700">
      <p>{{ loadError }}</p>
      <button
        type="button"
        class="mt-3 rounded-md border border-red-300 px-3 py-1.5 font-medium hover:bg-red-100"
        @click="loadCategories"
      >
        Reintentar
      </button>
    </div>

    <form
      v-else
      class="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      @submit.prevent="saveCategories"
    >
      <div
        v-for="category in form"
        :key="category.id"
        class="grid gap-3 border-b border-slate-100 pb-4 last:border-b-0 last:pb-0 sm:grid-cols-[auto_1fr_140px] sm:items-end"
      >
        <span class="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-sm font-semibold text-emerald-800">
          {{ category.position }}
        </span>
        <label class="block text-sm font-medium text-slate-700">
          Nombre
          <input
            v-model="category.name"
            type="text"
            maxlength="40"
            required
            class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600"
          >
        </label>
        <label class="block text-sm font-medium text-slate-700">
          Porcentaje
          <span class="relative mt-1 block">
            <input
              v-model="category.percentage"
              type="text"
              inputmode="decimal"
              required
              class="w-full rounded-md border border-slate-300 px-3 py-2 pr-8 text-right text-slate-900 outline-none focus:border-emerald-600"
            >
            <span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-500">%</span>
          </span>
        </label>
      </div>

      <div
        class="flex flex-wrap items-center justify-between gap-3 rounded-md px-3 py-2 text-sm"
        :class="sumBp === 10_000 ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'"
      >
        <span>Total asignado</span>
        <strong>{{ sumLabel }}</strong>
      </div>
      <p v-if="sumBp !== 10_000" class="text-sm text-amber-700">
        Los porcentajes deben sumar exactamente 100.00% para guardar.
      </p>
      <p v-else-if="!namesValid" class="text-sm text-amber-700">
        Los nombres deben tener de 1 a 40 caracteres y no repetirse.
      </p>

      <p v-if="saveError" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
        {{ saveError }}
      </p>
      <p v-if="successMessage" class="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
        {{ successMessage }}
      </p>

      <button
        type="submit"
        :disabled="!canSave"
        class="rounded-md bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {{ saving ? 'Guardando...' : 'Guardar categorías' }}
      </button>
    </form>
  </section>
</template>
