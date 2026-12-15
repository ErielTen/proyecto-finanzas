export interface AuthUser {
  id: string
  email: string
  createdAt: string
}

export function useAuth() {
  const user = useState<AuthUser | null>('auth-user', () => null)

  async function fetchMe(): Promise<AuthUser | null> {
    try {
      const response = await $fetch<{ user: AuthUser }>('/api/auth/me')
      user.value = response.user
      return response.user
    } catch {
      user.value = null
      return null
    }
  }

  async function register(email: string, password: string): Promise<AuthUser> {
    const response = await $fetch<{ user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: { email, password },
    })
    user.value = response.user
    return response.user
  }

  async function login(email: string, password: string): Promise<AuthUser> {
    const response = await $fetch<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    user.value = response.user
    return response.user
  }

  async function logout(): Promise<void> {
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
    } finally {
      user.value = null
    }
  }

  return { user, fetchMe, register, login, logout }
}
