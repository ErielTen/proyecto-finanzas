import { resolve } from 'node:path'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { closeDatabase, getDb } from '../utils/database'

try {
  migrate(getDb(), {
    migrationsFolder: resolve(process.cwd(), 'server/database/migrations'),
  })
  console.log('Migraciones aplicadas')
} finally {
  closeDatabase()
}
