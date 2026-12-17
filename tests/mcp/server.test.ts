import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { closeDatabase, getDb } from '../../server/utils/database'
import { getDashboard } from '../../server/services/dashboard'
import { randomUUID } from 'node:crypto'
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

function insertUserWithIncome(userId: string, amountCents: number): void {
  const sqlite = getDb().$client
  const now = new Date().toISOString()
  sqlite.prepare('INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
    .run(userId, `${userId}@example.com`, 'test-hash', now, now)

  const categoryIds = [randomUUID(), randomUUID(), randomUUID()]
  const percentages = [5000, 3000, 2000]
  const names = ['Necesidades', 'Gustos', 'Ahorro']
  const insertCategory = sqlite.prepare('INSERT INTO categories (id, user_id, name, position, percentage_bp, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
  categoryIds.forEach((categoryId, index) => {
    insertCategory.run(categoryId, userId, names[index], index + 1, percentages[index], now, now)
  })

  const incomeId = randomUUID()
  sqlite.prepare('INSERT INTO incomes (id, user_id, amount_cents, occurred_on, year_month, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)')
    .run(incomeId, userId, amountCents, '2020-01-15', '2020-01', now, now)

  const allocations = [
    Math.round(amountCents * 0.5),
    Math.round(amountCents * 0.3),
    0,
  ]
  allocations[2] = amountCents - allocations[0] - allocations[1]
  const insertAllocation = sqlite.prepare('INSERT INTO income_allocations (income_id, category_id, percentage_bp, amount_cents) VALUES (?, ?, ?, ?)')
  categoryIds.forEach((categoryId, index) => {
    insertAllocation.run(incomeId, categoryId, percentages[index], allocations[index])
  })
}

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
    insertUserWithIncome(process.env.FINANZAS_USER_ID, 300_000)
    const result = await getMonthSummary('2020-01')
    expect(result).toEqual(getDashboard('11111111-1111-4111-8111-111111111111', '2020-01'))
  })

  it('mapea meses inválidos a INVALID_MONTH por la herramienta', async () => {
    process.env.FINANZAS_USER_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
    const server = createMcpServer()
    const client = new Client({ name: 'test-client', version: '1.0.0' })
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    await server.connect(serverTransport)
    await client.connect(clientTransport)

    for (const month of ['2020-99', '2020-2', '0000-01']) {
      const response = await client.callTool({
        name: 'get_month_summary',
        arguments: { month },
      })
      const text = (response.content as { type: 'text'; text: string }[])[0]?.text ?? '{}'
      expect(JSON.parse(text)).toMatchObject({ code: 'INVALID_MONTH' })
    }

    await client.close()
    await server.close()
  })

  it('preserva FUTURE_MONTH y MONTH_STATE_CONFLICT en la herramienta', async () => {
    const userId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
    insertUserWithIncome(userId, 100_000)

    process.env.FINANZAS_USER_ID = userId
    const server = createMcpServer()
    const client = new Client({ name: 'test-client', version: '1.0.0' })
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    await server.connect(serverTransport)
    await client.connect(clientTransport)

    const future = await client.callTool({
      name: 'get_month_summary',
      arguments: { month: '2999-01' },
    })
    const futureText = (future.content as { type: 'text'; text: string }[])[0]?.text ?? '{}'
    expect(JSON.parse(futureText)).toMatchObject({ code: 'FUTURE_MONTH' })

    const pending = await client.callTool({
      name: 'get_month_summary',
      arguments: { month: '2020-02' },
    })
    const pendingText = (pending.content as { type: 'text'; text: string }[])[0]?.text ?? '{}'
    expect(JSON.parse(pendingText)).toMatchObject({ code: 'MONTH_STATE_CONFLICT' })

    await client.close()
    await server.close()
  })

  it('llama get_month_summary y aísla datos entre usuarios', async () => {
    const userA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const userB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    insertUserWithIncome(userA, 400_000)
    insertUserWithIncome(userB, 100_000)

    process.env.FINANZAS_USER_ID = userA
    const server = createMcpServer()
    const client = new Client({ name: 'test-client', version: '1.0.0' })
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    await server.connect(serverTransport)
    await client.connect(clientTransport)

    const response = await client.callTool({
      name: 'get_month_summary',
      arguments: { month: '2020-01' },
    })
    const text = (response.content as { type: 'text'; text: string }[])[0]?.text ?? '{}'
    const summary = JSON.parse(text)
    expect(summary.totals.assignedCents).toBe(400_000)

    await client.close()
    await server.close()

    process.env.FINANZAS_USER_ID = userB
    const serverB = createMcpServer()
    const clientB = new Client({ name: 'test-client-b', version: '1.0.0' })
    const [clientTransportB, serverTransportB] = InMemoryTransport.createLinkedPair()
    await serverB.connect(serverTransportB)
    await clientB.connect(clientTransportB)
    const responseB = await clientB.callTool({ name: 'get_month_summary', arguments: { month: '2020-01' } })
    const textB = (responseB.content as { type: 'text'; text: string }[])[0]?.text ?? '{}'
    expect(JSON.parse(textB).totals.assignedCents).toBe(100_000)
    await clientB.close()
    await serverB.close()
  })
})
