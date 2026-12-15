import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('users_email_unique').on(table.email),
    check('users_email_length', sql`length(${table.email}) BETWEEN 3 AND 254`),
  ],
)

export const categories = sqliteTable(
  'categories',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    position: integer('position').notNull(),
    percentageBp: integer('percentage_bp').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('categories_user_position_unique').on(table.userId, table.position),
    uniqueIndex('categories_user_name_unique').on(
      table.userId,
      sql`${table.name} COLLATE NOCASE`,
    ),
    index('categories_user_idx').on(table.userId),
    check('categories_name_length', sql`length(trim(${table.name})) BETWEEN 1 AND 40`),
    check('categories_position_range', sql`${table.position} BETWEEN 1 AND 3`),
    check(
      'categories_percentage_range',
      sql`${table.percentageBp} BETWEEN 0 AND 10000`,
    ),
  ],
)

export const incomes = sqliteTable(
  'incomes',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    amountCents: integer('amount_cents').notNull(),
    occurredOn: text('occurred_on').notNull(),
    yearMonth: text('year_month').notNull(),
    description: text('description'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('incomes_user_month_idx').on(table.userId, table.yearMonth),
    index('incomes_user_date_idx').on(table.userId, table.occurredOn),
    check(
      'incomes_amount_range',
      sql`${table.amountCents} BETWEEN 1 AND 9999999999`,
    ),
    check(
      'incomes_year_month_match',
      sql`${table.yearMonth} = substr(${table.occurredOn}, 1, 7)`,
    ),
    check(
      'incomes_description_length',
      sql`${table.description} IS NULL OR length(trim(${table.description})) BETWEEN 1 AND 160`,
    ),
  ],
)

export const incomeAllocations = sqliteTable(
  'income_allocations',
  {
    incomeId: text('income_id')
      .notNull()
      .references(() => incomes.id, { onDelete: 'cascade' }),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    percentageBp: integer('percentage_bp').notNull(),
    amountCents: integer('amount_cents').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.incomeId, table.categoryId] }),
    index('income_allocations_category_idx').on(table.categoryId),
    check(
      'income_allocations_percentage_range',
      sql`${table.percentageBp} BETWEEN 0 AND 10000`,
    ),
    check('income_allocations_amount_non_negative', sql`${table.amountCents} >= 0`),
  ],
)

export const expenses = sqliteTable(
  'expenses',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    amountCents: integer('amount_cents').notNull(),
    occurredOn: text('occurred_on').notNull(),
    yearMonth: text('year_month').notNull(),
    description: text('description'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('expenses_user_month_idx').on(table.userId, table.yearMonth),
    index('expenses_user_category_month_idx').on(
      table.userId,
      table.categoryId,
      table.yearMonth,
    ),
    check(
      'expenses_amount_range',
      sql`${table.amountCents} BETWEEN 1 AND 9999999999`,
    ),
    check(
      'expenses_year_month_match',
      sql`${table.yearMonth} = substr(${table.occurredOn}, 1, 7)`,
    ),
    check(
      'expenses_description_length',
      sql`${table.description} IS NULL OR length(trim(${table.description})) BETWEEN 1 AND 160`,
    ),
  ],
)

export const monthClosures = sqliteTable(
  'month_closures',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    yearMonth: text('year_month').notNull(),
    closedAt: text('closed_at').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('month_closures_user_month_unique').on(table.userId, table.yearMonth),
    index('month_closures_user_month_idx').on(table.userId, table.yearMonth),
  ],
)

export const monthCategoryBalances = sqliteTable(
  'month_category_balances',
  {
    closureId: text('closure_id')
      .notNull()
      .references(() => monthClosures.id, { onDelete: 'cascade' }),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    percentageBp: integer('percentage_bp').notNull(),
    carryInCents: integer('carry_in_cents').notNull(),
    assignedCents: integer('assigned_cents').notNull(),
    spentCents: integer('spent_cents').notNull(),
    closingBalanceCents: integer('closing_balance_cents').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.closureId, table.categoryId] }),
    index('month_category_balances_category_idx').on(table.categoryId),
    check(
      'month_category_balances_percentage_range',
      sql`${table.percentageBp} BETWEEN 0 AND 10000`,
    ),
    check(
      'month_category_balances_assigned_non_negative',
      sql`${table.assignedCents} >= 0`,
    ),
    check(
      'month_category_balances_spent_non_negative',
      sql`${table.spentCents} >= 0`,
    ),
    check(
      'month_category_balances_formula',
      sql`${table.closingBalanceCents} = ${table.carryInCents} + ${table.assignedCents} - ${table.spentCents}`,
    ),
  ],
)

export type User = typeof users.$inferSelect
export type Category = typeof categories.$inferSelect
export type Income = typeof incomes.$inferSelect
export type IncomeAllocation = typeof incomeAllocations.$inferSelect
export type Expense = typeof expenses.$inferSelect
export type MonthClosure = typeof monthClosures.$inferSelect
export type MonthCategoryBalance = typeof monthCategoryBalances.$inferSelect
