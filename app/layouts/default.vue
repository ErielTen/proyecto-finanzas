<script setup lang="ts">
const auth = useAuth()

const links = [
  { to: '/', label: 'Dashboard' },
  { to: '/incomes', label: 'Ingresos' },
  { to: '/expenses', label: 'Gastos' },
  { to: '/months', label: 'Meses' },
  { to: '/categories', label: 'Categorías' },
]

async function handleLogout() {
  await auth.logout()
  await navigateTo('/login')
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900">
    <header class="border-b border-slate-200 bg-white">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
        <NuxtLink to="/" class="text-lg font-semibold text-emerald-700">
          Finanzas
        </NuxtLink>
        <nav v-if="auth.user.value" class="flex flex-wrap gap-1 text-sm">
          <NuxtLink
            v-for="link in links"
            :key="link.to"
            :to="link.to"
            class="rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            active-class="bg-emerald-50 text-emerald-800"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>
        <div v-if="auth.user.value" class="ml-auto flex items-center gap-3 text-sm">
          <span class="text-slate-600">{{ auth.user.value.email }}</span>
          <button
            type="button"
            class="rounded-md border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-slate-100"
            @click="handleLogout"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </header>
    <main class="mx-auto max-w-6xl px-4 py-8">
      <slot />
    </main>
  </div>
</template>
