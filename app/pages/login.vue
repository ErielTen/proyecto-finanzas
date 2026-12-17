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
    await auth.login(email.value, password.value)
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
      <h1 class="text-2xl font-semibold">Iniciar sesión</h1>
      <p class="mt-1 text-sm text-slate-600">
        Usa tu cuenta para ver y registrar tus finanzas.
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
            autocomplete="current-password"
            required
            minlength="8"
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
          {{ loading ? 'Ingresando...' : 'Ingresar' }}
        </button>
      </form>

      <p class="mt-4 text-sm text-slate-600">
        ¿No tienes cuenta?
        <NuxtLink to="/register" class="font-medium text-emerald-700 hover:underline">
          Regístrate
        </NuxtLink>
      </p>
    </div>
  </section>
</template>
