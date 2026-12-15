export default defineNuxtConfig({
  compatibilityDate: '2026-12-15',
  devtools: { enabled: false },
  ssr: false,
  modules: ['@nuxt/ui', '@nuxt/eslint'],
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      title: 'Finanzas por categorías',
      htmlAttrs: { lang: 'es' },
    },
  },
  typescript: {
    strict: true,
    typeCheck: false,
  },
})
