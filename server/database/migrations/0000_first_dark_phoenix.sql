CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`position` integer NOT NULL,
	`percentage_bp` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "categories_name_length" CHECK(length(trim("categories"."name")) BETWEEN 1 AND 40),
	CONSTRAINT "categories_position_range" CHECK("categories"."position" BETWEEN 1 AND 3),
	CONSTRAINT "categories_percentage_range" CHECK("categories"."percentage_bp" BETWEEN 0 AND 10000)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_user_position_unique` ON `categories` (`user_id`,`position`);--> statement-breakpoint
CREATE UNIQUE INDEX `categories_user_name_unique` ON `categories` (`user_id`,"name" COLLATE NOCASE);--> statement-breakpoint
CREATE INDEX `categories_user_idx` ON `categories` (`user_id`);--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`category_id` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`occurred_on` text NOT NULL,
	`year_month` text NOT NULL,
	`description` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "expenses_amount_range" CHECK("expenses"."amount_cents" BETWEEN 1 AND 9999999999),
	CONSTRAINT "expenses_year_month_match" CHECK("expenses"."year_month" = substr("expenses"."occurred_on", 1, 7)),
	CONSTRAINT "expenses_description_length" CHECK("expenses"."description" IS NULL OR length(trim("expenses"."description")) BETWEEN 1 AND 160)
);
--> statement-breakpoint
CREATE INDEX `expenses_user_month_idx` ON `expenses` (`user_id`,`year_month`);--> statement-breakpoint
CREATE INDEX `expenses_user_category_month_idx` ON `expenses` (`user_id`,`category_id`,`year_month`);--> statement-breakpoint
CREATE TABLE `income_allocations` (
	`income_id` text NOT NULL,
	`category_id` text NOT NULL,
	`percentage_bp` integer NOT NULL,
	`amount_cents` integer NOT NULL,
	PRIMARY KEY(`income_id`, `category_id`),
	FOREIGN KEY (`income_id`) REFERENCES `incomes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "income_allocations_percentage_range" CHECK("income_allocations"."percentage_bp" BETWEEN 0 AND 10000),
	CONSTRAINT "income_allocations_amount_non_negative" CHECK("income_allocations"."amount_cents" >= 0)
);
--> statement-breakpoint
CREATE INDEX `income_allocations_category_idx` ON `income_allocations` (`category_id`);--> statement-breakpoint
CREATE TABLE `incomes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`occurred_on` text NOT NULL,
	`year_month` text NOT NULL,
	`description` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "incomes_amount_range" CHECK("incomes"."amount_cents" BETWEEN 1 AND 9999999999),
	CONSTRAINT "incomes_year_month_match" CHECK("incomes"."year_month" = substr("incomes"."occurred_on", 1, 7)),
	CONSTRAINT "incomes_description_length" CHECK("incomes"."description" IS NULL OR length(trim("incomes"."description")) BETWEEN 1 AND 160)
);
--> statement-breakpoint
CREATE INDEX `incomes_user_month_idx` ON `incomes` (`user_id`,`year_month`);--> statement-breakpoint
CREATE INDEX `incomes_user_date_idx` ON `incomes` (`user_id`,`occurred_on`);--> statement-breakpoint
CREATE TABLE `month_category_balances` (
	`closure_id` text NOT NULL,
	`category_id` text NOT NULL,
	`percentage_bp` integer NOT NULL,
	`carry_in_cents` integer NOT NULL,
	`assigned_cents` integer NOT NULL,
	`spent_cents` integer NOT NULL,
	`closing_balance_cents` integer NOT NULL,
	PRIMARY KEY(`closure_id`, `category_id`),
	FOREIGN KEY (`closure_id`) REFERENCES `month_closures`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "month_category_balances_percentage_range" CHECK("month_category_balances"."percentage_bp" BETWEEN 0 AND 10000),
	CONSTRAINT "month_category_balances_assigned_non_negative" CHECK("month_category_balances"."assigned_cents" >= 0),
	CONSTRAINT "month_category_balances_spent_non_negative" CHECK("month_category_balances"."spent_cents" >= 0),
	CONSTRAINT "month_category_balances_formula" CHECK("month_category_balances"."closing_balance_cents" = "month_category_balances"."carry_in_cents" + "month_category_balances"."assigned_cents" - "month_category_balances"."spent_cents")
);
--> statement-breakpoint
CREATE INDEX `month_category_balances_category_idx` ON `month_category_balances` (`category_id`);--> statement-breakpoint
CREATE TABLE `month_closures` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`year_month` text NOT NULL,
	`closed_at` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `month_closures_user_month_unique` ON `month_closures` (`user_id`,`year_month`);--> statement-breakpoint
CREATE INDEX `month_closures_user_month_idx` ON `month_closures` (`user_id`,`year_month`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "users_email_length" CHECK(length("users"."email") BETWEEN 3 AND 254)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);