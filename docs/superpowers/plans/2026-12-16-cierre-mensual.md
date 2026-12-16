# Cierre Mensual Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar el cierre manual de mes, deuda y arrastre por categoría con API, persistencia atómica e interfaz `/months`.

**Architecture:** Servicios Nitro consultan SQLite mediante Drizzle dentro de `BEGIN IMMEDIATE`, funciones puras calculan balances y cada endpoint delega al servicio correspondiente. La UI Vue consume la API y nunca recalcula ni persiste balances.

**Tech Stack:** Nuxt 4, Nitro, TypeScript estricto, Vue 3 `<script setup lang="ts">`, Nuxt UI/Tailwind, SQLite, Drizzle, Zod, Vitest, mejor-sqlite3.

## Global Constraints

- Dinero en centavos enteros; porcentajes en puntos base; no usar flotantes para dinero.
- Fechas `YYYY-MM-DD`, meses `YYYY-MM`, timestamps UTC ISO 8601 y zona `America/Panama` UTC-5 sin DST.
- No implementar reapertura, cierre automático, cascada, cierres provisionales, `month_events`, pago manual ni alertas.
- Toda consulta filtra por `user_id`; recurso ajeno responde `404 NOT_FOUND`.
- Toda escritura dependiente del estado del mes verifica el estado dentro de `withImmediateTransaction()`.
- Cierre atómico: insertar `month_closures` y exactamente tres `month_category_balances` o revertir todo.
- Cierre idempotente: segundo cierre válido devuelve el cierre existente sin crear ni alterar filas.
- Commits en español con Conventional Commits, máximo 72 caracteres, autor `Finanzas Agent <agent@finanzas.local>` y pie `Refs #8`.

---

## File Structure

- Modify: `shared/domain/money.ts` — añadir funciones puras de balance y totales.
- Modify: `shared/domain/dates.ts` si falta una operación; no modificarlo si `previousMonth`, `isValidMonth`, `isFutureMonth` y `compareMonths` ya cubren el plan.
- Create: `server/schemas/months.ts` — valida `limit` y `confirm`.
- Modify: `server/services/months.ts` — reemplazar helper mínimo por dominio completo de lista, detalle y cierre.
- Create: `server/api/months/index.get.ts`.
- Create: `server/api/months/[month].get.ts`.
- Create: `server/api/months/[month]/close.post.ts`.
- Modify: `app/layouts/default.vue` — añadir enlace `Meses`.
- Create: `app/pages/months.vue`.
- Create: `tests/unit/closure.test.ts`.
- Create: `tests/api/months.test.ts`.
- Modify: `CHANGELOG.md` y `specs/ai-log.md` al cierre del PR.

## Interfaces

Task 1 produces:

```ts
export interface CategoryCloseValues {
  categoryId: string
  categoryName: string
  percentageBp: number
  carryInCents: number
  assignedCents: number
  spentCents: number
}

export interface CategoryCloseResult extends CategoryCloseValues {
  closingBalanceCents: number
  availableCents: number
  debtCents: number
  surplusCents: number
}

export function calculateCategoryClose(input: CategoryCloseValues): CategoryCloseResult
export function sumCloseTotals(items: CategoryCloseResult[]): {
  carryInCents: number
  assignedCents: number
  spentCents: number
  availableCents: number
  debtCents: number
  surplusCents: number
}
```

Task 3 consumes those interfaces and produces:

```ts
export interface MonthListItem {
  month: string
  status: 'open' | 'closed'
  closedAt: string | null
  debtCents: number
  surplusCents: number
}

export interface MonthDetailView {
  month: string
  status: 'open' | 'closed'
  canClose: boolean
  closure: ClosureView | null
}

export interface ClosureCategoryView {
  categoryId: string
  categoryName: string
  percentageBp: number
  carryInCents: number
  assignedCents: number
  spentCents: number
  availableCents: number
  debtCents: number
}

export interface ClosureView {
  month: string
  status: 'closed'
  closedAt: string
  categories: ClosureCategoryView[]
  totals: {
    carryInCents: number
    assignedCents: number
    spentCents: number
    availableCents: number
    debtCents: number
    surplusCents: number
  }
}

export function listMonths(userId: string, limit: number): { data: MonthListItem[] }
export function getMonth(userId: string, month: string): MonthDetailView
export function closeMonth(userId: string, month: string): ClosureView
```

Task 4 maps those functions to events.

### Task 1: Dominio puro del cierre

**Files:**
- Modify: `shared/domain/money.ts`
- Test: `tests/unit/closure.test.ts`

- [ ] **Step 1: Write failing tests for category formula, debt/surplus and totals.**

```ts
import { describe, expect, it } from 'vitest'
import { calculateCategoryClose, sumCloseTotals } from '../../shared/domain/money'

describe('dominio de cierre mensual', () => {
  it('calcula closing, deuda y sobrante por categoría', () => {
    expect(calculateCategoryClose({
      categoryId: 'cat-1',
      categoryName: 'Necesidades',
      percentageBp: 5000,
      carryInCents: 0,
      assignedCents: 150_000,
      spentCents: 160_000,
    })).toEqual({
      categoryId: 'cat-1',
      categoryName: 'Necesidades',
      percentageBp: 5000,
      carryInCents: 0,
      assignedCents: 150_000,
      spentCents: 160_000,
      closingBalanceCents: -10_000,
      availableCents: -10_000,
      debtCents: 10_000,
      surplusCents: 0,
    })
  })

  it('suma deuda y sobrante sin netear categorías', () => {
    const values = [
      calculateCategoryClose({ categoryId: 'a', categoryName: 'A', percentageBp: 5000, carryInCents: 0, assignedCents: 150_000, spentCents: 160_000 }),
      calculateCategoryClose({ categoryId: 'b', categoryName: 'B', percentageBp: 3000, carryInCents: 0, assignedCents: 90_000, spentCents: 80_000 }),
      calculateCategoryClose({ categoryId: 'c', categoryName: 'C', percentageBp: 2000, carryInCents: 0, assignedCents: 60_000, spentCents: 50_000 }),
    ]

    expect(sumCloseTotals(values)).toEqual({
      carryInCents: 0,
      assignedCents: 300_000,
      spentCents: 290_000,
      availableCents: 10_000,
      debtCents: 10_000,
      surplusCents: 20_000,
    })
  })

  it('paga deuda solo al tener disponible positivo', () => {
    expect(calculateCategoryClose({ categoryId: 'a', categoryName: 'A', percentageBp: 5000, carryInCents: -10_000, assignedCents: 150_000, spentCents: 130_000 }).closingBalanceCents).toBe(10_000)
  })
})
```

- [ ] **Step 2: Run unit test and verify it fails.**

Run: `npm run test:unit -- tests/unit/closure.test.ts`
Expected: `FAIL` with `calculateCategoryClose is not a function` or exported-symbol failure.

- [ ] **Step 3: Add the interfaces and functions to `shared/domain/money.ts`.**

```ts
export interface CategoryCloseValues {
  categoryId: string
  categoryName: string
  percentageBp: number
  carryInCents: number
  assignedCents: number
  spentCents: number
}

export interface CategoryCloseResult extends CategoryCloseValues {
  closingBalanceCents: number
  availableCents: number
  debtCents: number
  surplusCents: number
}

export function calculateCategoryClose(input: CategoryCloseValues): CategoryCloseResult {
  const closingBalanceCents =
    input.carryInCents + input.assignedCents - input.spentCents

  return {
    ...input,
    closingBalanceCents,
    availableCents: closingBalanceCents,
    debtCents: Math.max(0, -closingBalanceCents),
    surplusCents: Math.max(0, closingBalanceCents),
  }
}

export function sumCloseTotals(items: CategoryCloseResult[]) {
  return {
    carryInCents: items.reduce((total, item) => total + item.carryInCents, 0),
    assignedCents: items.reduce((total, item) => total + item.assignedCents, 0),
    spentCents: items.reduce((total, item) => total + item.spentCents, 0),
    availableCents: items.reduce((total, item) => total + item.availableCents, 0),
    debtCents: items.reduce((total, item) => total + item.debtCents, 0),
    surplusCents: items.reduce((total, item) => total + item.surplusCents, 0),
  }
}
```

- [ ] **Step 4: Run unit test and verify pass.**

Run: `npm run test:unit -- tests/unit/closure.test.ts`
Expected: 1 file, 3 tests passed.

- [ ] **Step 5: Commit.**

```bash
git add shared/domain/money.ts tests/unit/closure.test.ts
git -c user.name="Finanzas Agent" -c user.email="agent@finanzas.local" commit --author="Finanzas Agent <agent@finanzas.local>" -m "feat(cierre): agrega dominio de balances" -m "Agrega fórmula de cierre, deuda y sobrante por categoría sin neteo." -m "Refs #8"
```

### Task 2: Esquemas Zod de meses y cierre

**Files:**
- Create: `server/schemas/months.ts`
- Test: `tests/unit/closure.test.ts`

- [ ] **Step 1: Add schema tests.**

```ts
import { closeMonthBodySchema, monthLimitSchema } from '../../server/schemas/months'

it('exige confirmación literal true', () => {
  expect(closeMonthBodySchema.safeParse({ confirm: true }).success).toBe(true)
  expect(closeMonthBodySchema.safeParse({ confirm: false }).success).toBe(false)
  expect(closeMonthBodySchema.safeParse({}).success).toBe(false)
})

it('limita la consulta entre uno y veinticuatro meses', () => {
  expect(monthLimitSchema.safeParse(1).success).toBe(true)
  expect(monthLimitSchema.safeParse(24).success).toBe(true)
  expect(monthLimitSchema.safeParse(0).success).toBe(false)
  expect(monthLimitSchema.safeParse(25).success).toBe(false)
})
```

- [ ] **Step 2: Run test and verify fail.**

Run: `npm run test:unit -- tests/unit/closure.test.ts`
Expected: module `server/schemas/months` not found.

- [ ] **Step 3: Create `server/schemas/months.ts`.**

```ts
import { z } from 'zod'

export const monthLimitSchema = z.number().int().min(1).max(24)

export const closeMonthBodySchema = z.object({
  confirm: z.literal(true),
})

export type CloseMonthBody = z.infer<typeof closeMonthBodySchema>
```

- [ ] **Step 4: Run test and verify pass.**

Run: `npm run test:unit -- tests/unit/closure.test.ts`
Expected: all closure tests passed.

- [ ] **Step 5: Commit.**

```bash
git add server/schemas/months.ts tests/unit/closure.test.ts
git -c user.name="Finanzas Agent" -c user.email="agent@finanzas.local" commit --author="Finanzas Agent <agent@finanzas.local>" -m "feat(cierre): valida límite y confirmación" -m "Agrega Zod para limit y confirm: true sin ampliar el alcance." -m "Refs #8"
```

### Task 3: Servicio de meses, arrastre y cierre atómico

**Files:**
- Modify: `server/services/months.ts`
- Test: `tests/api/months.test.ts`

- [ ] **Step 1: Write failing API tests for list/detail/close/idempotency/order/empty/concurrency.**

Create `tests/api/months.test.ts` using the Nuxt test-utils pattern already used in `tests/api/incomes.test.ts` and `tests/api/expenses.test.ts`. The test suite must register one user, obtain categories, post movements, and perform assertions in this order:

```ts
it('AC-CIE-01 calcula -10000 / +10000 / +10000 y es atómico', async () => {
  // POST 300000 cents in 2020-01
  // POST expenses 160000 / 80000 / 50000 in January
  // POST /api/months/2020-01/close { confirm: true }
  // expect 200 and closing balances [-10000, 10000, 10000]
  // expect totals debtCents 10000, surplusCents 20000
})

it('AC-CIE-02 exige confirmación y mantiene el mes cerrado', async () => {
  // POST close without confirm -> 422 CONFIRMATION_REQUIRED
  // POST close with confirm true -> 200
  // POST/PATCH/DELETE income or expense in month -> 409 MONTH_CLOSED
})

it('AC-CIE-03 es idempotente', async () => {
  // close twice with confirm true
  // expect both 200 and same closure id-independent values
  // select month_closures by user/month and expect count 1
})

it('AC-CIE-04 rechaza febrero hasta cerrar enero', async () => {
  // January and February movements exist
  // close February -> 409 MONTH_STATE_CONFLICT
  // close January -> 200
  // close February -> 200
  // February carry_in equals January closing balances
})

it('AC-CIE-05 permite cerrar un mes vacío manualmente', async () => {
  // POST close 2020-03 confirm true -> 200
  // expect three zero assigned/spent closing rows
  // GET months and ensure current behavior
})

it('AC-CIE-06 is atomic on balance failure', async () => {
  // Inject an invalid category id or force SQLite constraint in one balance
  // close returns 500
  // month_closures count remains zero
})

it('AC-DEU-01..05 and carry-in are category-isolated', async () => {
  // Close January with -100/+100/+100
  // February income 300000 and expenses 130000/90000/60000
  // February available -100? Wait: second category etc
  // Close February and confirm 100/+100/+100 or persistence values from rules
})

it('rejects foreign-month access and malformed future month', async () => {
  // user A closure is not accessible to user B -> 404
  // GET /api/months/2026-2 -> 400 BAD_REQUEST
  // GET /api/months/future-month -> 422 FUTURE_MONTH
})

it('serializes concurrent closes as one closure', async () => {
  // issue two close requests concurrently with Promise.all
  // both 200, closure count 1, balance count 3
})
```

- [ ] **Step 2: Run API test and verify fail.**

Run: `npm run test:api -- tests/api/months.test.ts`
Expected: 404 routes not found or service functions missing.

- [ ] **Step 3: Implement private SQL helpers and public functions in `server/services/months.ts`.**

Existing `isMonthClosed` and `assertMonthOpen` stay. Add or preserve these imports:

```ts
import { randomUUID } from 'node:crypto'
import { and, asc, eq, inArray, lt, desc } from 'drizzle-orm'
import {
  categories,
  expenses,
  incomeAllocations,
  incomes,
  monthCategoryBalances,
  monthClosures,
} from '../database/schema'
import { calculateCategoryClose, sumCloseTotals } from '../../shared/domain/money'
import { compareMonths, isFutureMonth, isValidMonth, nowIso, previousMonth, toMonthInPanama } from '../../shared/domain/dates'
```

Implement these rules:

1. `parseMonth` rejects malformed route/query months with `BAD_REQUEST`.
2. `hasFutureMonth` rejects closing/detail with `FUTURE_MONTH`.
3. `findLatestClosureBefore(userId, month)` reads closure month `< month` descending and gets its balance rows.
4. `hasPendingPreviousMovement(userId, month)` builds one set of distinct `yearMonth` from incomes and expenses, excludes months `>= month`, and checks no closure for each month with movements.
5. `listMonths` combines closure months and movement months, includes current month, sorts descending, and caps by `limit`.
6. `getMonth` returns closed detail from stored balances; open detail sets `canClose` only after checking future and pending previous movements.
7. `closeMonth` validates inside `withImmediateTransaction`:
   - reject future month;
   - return stored closure if existing;
   - reject pending previous movement;
   - read three categories ordered by position;
   - sum allocations by `incomeAllocations` joined to `incomes` for month/user/category;
   - sum expenses from `expenses` for month/user/category;
   - use latest previous closing balance per category as carry-in, zero if absent;
   - calculate and insert closure plus exactly three balance rows;
   - return closure view from persisted rows.

The close implementation must use one of these Drizzle transaction patterns:

```ts
export function closeMonth(userId: string, month: string): ClosureView {
  if (!isValidMonth(month)) throw badRequest('Mes inválido')
  if (isFutureMonth(month)) throw unprocessable('FUTURE_MONTH', 'El mes no puede ser futuro')

  return withImmediateTransaction(() => {
    const existing = getDb()
      .select()
      .from(monthClosures)
      .where(and(eq(monthClosures.userId, userId), eq(monthClosures.yearMonth, month)))
      .get()

    if (existing) return readClosureView(userId, existing)

    assertNoPendingPreviousMovement(userId, month)

    // insert closure and exactly three balances
  })
}
```

- [ ] **Step 4: Run API tests and verify pass.**

Run: `npm run test:api -- tests/api/months.test.ts`
Expected: all month API tests pass.

- [ ] **Step 5: Commit service.**

```bash
git add server/services/months.ts tests/api/months.test.ts
git -c user.name="Finanzas Agent" -c user.email="agent@finanzas.local" commit --author="Finanzas Agent <agent@finanzas.local>" -m "feat(cierre): implementa servicio mensual" -m "Agrega listados, detalle, arrastre, idempotencia y cierre inmediato atómico." -m "Refs #8"
```

### Task 4: Endpoints Nitro

**Files:**
- Create: `server/api/months/index.get.ts`
- Create: `server/api/months/[month].get.ts`
- Create: `server/api/months/[month]/close.post.ts`

- [ ] **Step 1: Write endpoint contract tests if not already covered by Task 3.**

Reuse `tests/api/months.test.ts` and ensure route parameter, auth, response codes and confirmation are tested:

```ts
it('GET /api/months requires auth and defaults limit to 12', async () => {
  expect((await request('/api/months')).status).toBe(401)
  const response = await request('/api/months', { headers: { cookie } })
  expect(response.status).toBe(200)
  expect((response.body as { data: unknown[] }).data).toContainEqual(expect.objectContaining({ month: toMonthInPanama() }))
})

it('limit rejects values outside 1..24', async () => {
  expect((await request('/api/months?limit=25', { headers: { cookie } })).status).toBe(422)
})

it('close requires application/json and confirm true', async () => {
  expect((await request('/api/months/2020-01/close', { method: 'POST', headers: { cookie }, body: {} })).status).toBe(422)
})
```

- [ ] **Step 2: Verify fail before endpoints exist.**

Run: `npm run test:api -- tests/api/months.test.ts`
Expected: 404 for `/api/months`.

- [ ] **Step 3: Implement endpoints.**

`server/api/months/index.get.ts`:

```ts
import { defineEventHandler, getQuery } from 'h3'
import { monthLimitSchema } from '../../schemas/months'
import { listMonths } from '../../services/months'
import { requireUser } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const raw = getQuery(event).limit
    const limit = raw === undefined ? 12 : monthLimitSchema.parse(Number(raw))
    return listMonths(user.id, limit)
  }),
)
```

`server/api/months/[month].get.ts`:

```ts
import { defineEventHandler, getRouterParam } from 'h3'
import { isValidMonth } from '../../../shared/domain/dates'
import { getMonth } from '../../services/months'
import { requireUser } from '../../utils/auth'
import { apiHandler } from '../../utils/errors'
import { badRequest } from '../../utils/errors'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const month = getRouterParam(event, 'month')
    if (!month || !isValidMonth(month)) throw badRequest('Mes inválido')
    return getMonth(user.id, month)
  }),
)
```

`server/api/months/[month]/close.post.ts`:

```ts
import { defineEventHandler, getRouterParam } from 'h3'
import { isValidMonth } from '../../../../shared/domain/dates'
import { closeMonthBodySchema } from '../../../schemas/months'
import { closeMonth } from '../../../services/months'
import { requireUser } from '../../../utils/auth'
import { apiHandler, unprocessable } from '../../../utils/errors'
import { readJsonBody } from '../../../utils/http'

export default defineEventHandler((event) =>
  apiHandler(event, async () => {
    const user = await requireUser(event)
    const month = getRouterParam(event, 'month')
    if (!month || !isValidMonth(month)) throw unprocessable('VALIDATION_ERROR', 'Mes inválido')
    const body = await readJsonBody(event, closeMonthBodySchema)
    if (body.confirm !== true) throw unprocessable('CONFIRMATION_REQUIRED', 'Se requiere confirmación')
    return closeMonth(user.id, month)
  }),
)
```

Note: `readJsonBody` already maps Zod errors to `422 VALIDATION_ERROR`, but `confirm: false` must produce `CONFIRMATION_REQUIRED` rather than Zod validation. The implementation must parse content with Zod as a permissive object and inspect `confirm === true` in the service. Replace the literal schema at the route with `{ confirm: z.boolean().optional() }` or use `readJsonBody(event, z.object({ confirm: z.unknown().optional() }))` and throw `CONFIRMATION_REQUIRED` in the endpoint.

- [ ] **Step 4: Run API tests and verify pass.**

Run: `npm run test:api -- tests/api/months.test.ts`
Expected: all endpoint tests pass.

- [ ] **Step 5: Commit.**

```bash
git add server/api/months tests/api/months.test.ts
git -c user.name="Finanzas Agent" -c user.email="agent@finanzas.local" commit --author="Finanzas Agent <agent@finanzas.local>" -m "feat(cierre): expone API de meses" -m "Agrega listado, detalle y cierre confirmado con los códigos especificados." -m "Refs #8"
```

### Task 5: UI `/months`

**Files:**
- Modify: `app/layouts/default.vue`
- Create: `app/pages/months.vue`
- Test: Typecheck/build plus manual verification checklist

- [ ] **Step 1: Add navigation and create the page shell.**

Modify `app/layouts/default.vue`:

```vue
const links = [
  { to: '/', label: 'Dashboard' },
  { to: '/incomes', label: 'Ingresos' },
  { to: '/expenses', label: 'Gastos' },
  { to: '/months', label: 'Meses' },
  { to: '/categories', label: 'Categorías' },
]
```

Create `app/pages/months.vue` with `<script setup lang="ts">`, interfaces for the API responses, no imported domain logic and no cent-to-currency arithmetic beyond integer formatting via `formatUsd`.

- [ ] **Step 2: Implement month input, detail loading and close confirmation.**

The page must:

- Default `month` to `toMonthInPanama()` only in the browser by `$fetch` detail fallback; preferably initialize `month = ''`, call `GET /api/months/:month` after user selection and call list to derive current month.
- Fetch `GET /api/months?limit=12` and `GET /api/months/:month`.
- Store `{ month, status, canClose, closure }`.
- Show `closure.categories` when closed and each category's `carryInCents`, `assignedCents`, `spentCents`, `availableCents` and `debtCents`.
- Show `closure.totals` with separate debt/surplus values.
- Disable closing while `closing=true`.
- Ask `window.confirm(...)` before sending `{ confirm: true }`.
- Send `POST /api/months/${month}/close` with JSON.
- Reload detail and list after success.
- Show uniform `getApiErrorMessage(error)` errors.

- [ ] **Step 3: Run typecheck and build.**

Run: `npm run typecheck && npm run build`
Expected: no Vue/TypeScript errors and Nuxt build success.

- [ ] **Step 4: Commit UI.**

```bash
git add app/layouts/default.vue app/pages/months.vue
git -c user.name="Finanzas Agent" -c user.email="agent@finanzas.local" commit --author="Finanzas Agent <agent@finanzas.local>" -m "feat(cierre): agrega pantalla de meses" -m "Agrega consulta, confirmación y visualización de balances por categoría." -m "Refs #8"
```

### Task 6: API regresión, seguridad y atomicidad

**Files:**
- Modify: `tests/api/months.test.ts`
- Modify: `tests/unit/closure.test.ts`

- [ ] **Step 1: Add all acceptance criteria tests named in the plan.**

The suite must cover:

- AC-CIE-01 through AC-CIE-06.
- AC-DEU-01 through AC-DEU-05.
- AC-MES-02 and AC-MES-04.
- AC-VAL-01 for movement amounts if the suite creates movements, already covered elsewhere but close suite must leave no invalid state.
- AC-VAL-03 for month routes malformed where applicable: `400 BAD_REQUEST`.
- AC-AUTH-03 for closed resources and cross-user closure access `404`.

- [ ] **Step 2: Run full test suite and verify pass.**

Run: `npm run lint && npm run typecheck && npm run test && npm run build`
Expected: lint/typecheck success, 11+ test files, 80+ tests, build success.

- [ ] **Step 3: Commit test additions only if not included in an earlier task.**

```bash
git add tests/unit/closure.test.ts tests/api/months.test.ts
git -c user.name="Finanzas Agent" -c user.email="agent@finanzas.local" commit --author="Finanzas Agent <agent@finanzas.local>" -m "test(cierre): cubre cierres y deuda" -m "Agrega regresiones de orden, idempotencia, atomicidad, deuda y aislamiento." -m "Refs #8"
```

### Task 7: Documentación, PR y revisión

**Files:**
- Modify: `CHANGELOG.md`
- Modify: `specs/ai-log.md`
- Create: `PR` body in GitHub

- [ ] **Step 1: Update CHANGELOG under Unreleased.**

Add:

```markdown
- Cierre mensual del MVP: cierre manual con confirmación, cálculo por categoría,
  arrastre firmado, deuda/sobrante sin neteo, idempotencia e inmuteabilidad,
  pantalla `/months` y protección de movimientos en meses cerrados.
```

- [ ] **Step 2: Add an append-only AI log entry for issue #8 after implementation.**

Include date, issue, agent, branch, commits, files, decisions, tests, risks and status. Never modify previous entries.

- [ ] **Step 3: Run quality gates.**

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

All must exit zero before committing documentation or opening the PR.

- [ ] **Step 4: Push and open draft PR.**

```bash
git push -u origin feat/8-cierre
gh pr create --base develop --head feat/8-cierre --draft --title "feat(cierre): agrega cierre mensual y arrastre" --body-file <pr-body>
```

- [ ] **Step 5: Wait for CI, mark ready and request revisor review.**

```bash
gh pr checks <numero> --watch --interval 10
gh pr ready <numero>
```

A PR must not be merged while blocked by review findings. Use merge commit only after approval.

- [ ] **Step 6: Merge, close issue and append final close entry.**

```bash
gh pr merge <numero> --merge --delete-branch
gh issue close 8 --comment "Resuelto y fusionado a develop tras CI y revisión."
```

Add a final append-only documentation PR for `AI-###` following the documented close pattern only after `develop` CI is green.
