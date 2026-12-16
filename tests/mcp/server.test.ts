import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { closeDatabase, getDb } from '../../server/utils/database'
import { getDashboard } from '../../server/services/dashboard'
import { createMcpServer, getMcpUserId, getMonthSummary } from '../../mcp/server'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'

const directory = mkdtempSync(join(tmpdir(), 'finanzas-mcp-server-'))
process.env.DATABASE_PATH = join(directory, 'test.db')

beforeAll(() => {
  migrate(getDb(), { migrationsFolder: resolve(process.cwd(), 'server/database/migrations') })
  closeDatabase()
})

afterAll(() => {
  closeDatabase()
  rmSync(directory, { recursive: true, force: true })
})

describe('servidor MCP MVP', () => {
  it('falla cerrado sin FINANZAS_USER_ID', () => {
    delete process.env.FINANZAS_USER_ID
    expect(() => getMcpUserId()).toThrow('USER_NOT_CONFIGURED')
  })

  it('rechaza FINANZAS_USER_ID que no sea UUID', () => {
    process.env.FINANZAS_USER_ID = 'no-es-uuid'
    expect(() => getMcpUserId()).toThrow('USER_NOT_CONFIGURED')
  })

  it('expone solamente get_month_summary', async () => {
    process.env.FINANZAS_USER_ID = '11111111-1111-4111-8111-111111111111'
    const server = createMcpServer()
    const client = new Client({ name: 'test-client', version: '1.0.0' })
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    await server.connect(serverTransport)
    await client.connect(clientTransport)

    const tools = await client.listTools()
    expect(tools.tools.map((tool) => tool.name)).toEqual(['get_month_summary'])

    await client.close()
    await server.close()
  })

  it('delega el resumen al dashboard del usuario', async () => {
    process.env.FINANZAS_USER_ID = '11111111-1111-4111-8111-111111111111'
    const result = await getMonthSummary('2020-01')
    expect(result).toEqual(getDashboard('11111111-1111-4111-8111-111111111111', '2020-01'))
  })
})
