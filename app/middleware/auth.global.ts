export default defineNuxtRouteMiddleware(async (to) => {
  const publicPages = new Set(['/login', '/register'])
  const auth = useAuth()

  if (!auth.user.value) {
    await auth.fetchMe()
  }

  if (!auth.user.value && !publicPages.has(to.path)) {
    return navigateTo('/login')
  }

  if (auth.user.value && publicPages.has(to.path)) {
    return navigateTo('/')
  }
})
