<script setup lang="ts">
const auth = useAuth()
const email = ref('')
const password = ref('')
const errorMessage = ref('')
const loading = ref(false)

async function submit() {
  errorMessage.value = ''
  loading.value = true
  try {
    await auth.register(email.value, password.value)
    await navigateTo('/')
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="mx-auto max-w-md">
    <div class="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 class="text-2xl font-semibold">Crear cuenta</h1>
      <p class="mt-1 text-sm text-slate-600">
        Se crearán tus tres categorías iniciales: Necesidades, Gustos y Ahorro.
      </p>

      <form class="mt-6 space-y-4" @submit.prevent="submit">
        <label class="block text-sm font-medium text-slate-700">
          Email
          <input
            v-model="email"
            type="email"
            autocomplete="email"
            required
            class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600"
          >
        </label>
        <label class="block text-sm font-medium text-slate-700">
          Contraseña
          <input
            v-model="password"
            type="password"
            autocomplete="new-password"
            required
            minlength="8"
            maxlength="72"
            class="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600"
          >
        </label>
        <p v-if="errorMessage" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {{ errorMessage }}
        </p>
        <button
          type="submit"
          :disabled="loading"
          class="w-full rounded-md bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {{ loading ? 'Creando cuenta...' : 'Registrarme' }}
        </button>
      </form>

      <p class="mt-4 text-sm text-slate-600">
        ¿Ya tienes cuenta?
        <NuxtLink to="/login" class="font-medium text-emerald-700 hover:underline">
          Inicia sesión
        </NuxtLink>
      </p>
    </div>
  </section>
</template>
