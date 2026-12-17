import { z } from 'zod'
import Database from 'better-sqlite3'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../server/database/schema'
import { getDashboard } from '../server/services/dashboard'
import { AppError } from '../server/utils/errors'

export function getMcpUserId(): string {
  const parsed = z.uuid().safeParse(process.env.FINANZAS_USER_ID)
  if (!parsed.success) throw new Error('USER_NOT_CONFIGURED')
  return parsed.data
}

export function openReadonlyDatabase(path: string): Database.Database {
  return new Database(path, { readonly: true, fileMustExist: true })
}

export async function getMonthSummary(month: string) {
  const userId = getMcpUserId()
  const monthSchema = z.string().regex(/^\d{4}-\d{2}$/)
  const parsed = monthSchema.safeParse(month)
  if (!parsed.success) throw new AppError('INVALID_MONTH', 400, 'Mes inválido')

  const [year, monthNumber] = parsed.data.split('-').map(Number)
  if (year === undefined || monthNumber === undefined || year < 1 || monthNumber < 1 || monthNumber > 12) {
    throw new AppError('INVALID_MONTH', 400, 'Mes inválido')
  }

  const databasePath = process.env.DATABASE_PATH ?? './data/finanzas.db'
  const readonly = openReadonlyDatabase(databasePath)
  try {
    const database = drizzle(readonly, { schema })
    return getDashboard(userId, parsed.data, database)
  } finally {
    readonly.close()
  }
}

export function createMcpServer(): McpServer {
  getMcpUserId()
  const server = new McpServer({
    name: 'finanzas',
    version: '1.0.0',
  })

  server.registerTool('get_month_summary', {
    title: 'Resumen mensual',
    description: 'Devuelve el resumen financiero de solo lectura del usuario configurado.',
    inputSchema: {
      month: z.string().optional(),
    },
  }, async ({ month }) => {
    try {
      const targetMonth = month ?? new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Panama',
        year: 'numeric',
        month: '2-digit',
      }).format(new Date()).replace('/', '-')
      const summary = await getMonthSummary(targetMonth)
      return {
        content: [{ type: 'text', text: JSON.stringify(summary) }],
        structuredContent: summary,
      }
    } catch (error) {
      if (error instanceof AppError) {
        return {
          isError: true,
          content: [{ type: 'text', text: JSON.stringify({ code: error.code, message: error.message }) }],
        }
      }
      return {
        isError: true,
        content: [{ type: 'text', text: JSON.stringify({ code: 'INTERNAL_ERROR', message: 'Error interno del servidor' }) }],
      }
    }
  })

  return server
}

export async function startMcpServer(): Promise<void> {
  const server = createMcpServer()
  await server.connect(new StdioServerTransport())
}
