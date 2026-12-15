<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-slate-50 p-6">
    <div class="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <p class="text-sm font-medium text-emerald-700">Error {{ props.error.statusCode }}</p>
      <h1 class="mt-2 text-2xl font-semibold">
        {{ props.error.statusCode === 404 ? 'Página no encontrada' : 'Algo salió mal' }}
      </h1>
      <p class="mt-2 text-sm text-slate-600">{{ props.error.message }}</p>
      <UButton class="mt-6" to="/" label="Volver al inicio" />
    </div>
  </div>
</template>
