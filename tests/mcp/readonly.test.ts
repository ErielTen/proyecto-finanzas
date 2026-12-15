import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'

describe('SQLite de solo lectura para MCP', () => {
  it('permite leer pero rechaza escrituras en modo readonly', () => {
    const directory = mkdtempSync(join(tmpdir(), 'finanzas-mcp-'))
    const path = join(directory, 'test.db')

    try {
      const writable = new Database(path)
      writable.exec('CREATE TABLE items (id TEXT PRIMARY KEY)')
      writable.close()

      const readonly = new Database(path, { readonly: true, fileMustExist: true })
      expect(readonly.prepare('SELECT COUNT(*) AS count FROM items').get()).toEqual({
        count: 0,
      })
      expect(() =>
        readonly.prepare('INSERT INTO items (id) VALUES (?)').run('1'),
      ).toThrow()
      readonly.close()
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })
})
