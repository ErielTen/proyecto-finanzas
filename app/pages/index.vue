<script setup lang="ts">
const auth = useAuth()
</script>

<template>
  <section class="space-y-4">
    <p class="text-sm font-medium uppercase tracking-wide text-emerald-700">
      Proyecto finanzas
    </p>
    <h1 class="text-3xl font-semibold">Hola{{ auth.user.value ? `, ${auth.user.value.email}` : '' }}</h1>
    <p class="max-w-2xl text-slate-600">
      Tu sesión está activa. Las categorías, ingresos, gastos, cierre y dashboard
      se incorporan en los siguientes issues.
    </p>
  </section>
</template>
