import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    hookTimeout: 180_000,
    testTimeout: 180_000,
    fileParallelism: false,
  },
})
