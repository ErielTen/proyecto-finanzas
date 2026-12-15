import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import * as schema from '../database/schema'

let sqlite: Database.Database | null = null
let db: BetterSQLite3Database<typeof schema> | null = null

export function getDatabasePath(): string {
  return resolve(process.env.DATABASE_PATH ?? './data/finanzas.db')
}

export function getSqlite(): Database.Database {
  if (!sqlite) {
    const path = getDatabasePath()
    mkdirSync(dirname(path), { recursive: true })
    sqlite = new Database(path)
    sqlite.pragma('foreign_keys = ON')
    sqlite.pragma('journal_mode = WAL')
    sqlite.pragma('busy_timeout = 5000')
    sqlite.pragma('synchronous = NORMAL')
  }

  return sqlite
}

export function getDb(): BetterSQLite3Database<typeof schema> {
  if (!db) {
    db = drizzle(getSqlite(), { schema })
  }

  return db
}

export function withTransaction<T>(callback: () => T): T {
  return getSqlite().transaction(callback)()
}

export function withImmediateTransaction<T>(callback: () => T): T {
  return getSqlite().transaction(callback).immediate()
}

export function closeDatabase(): void {
  sqlite?.close()
  sqlite = null
  db = null
}
