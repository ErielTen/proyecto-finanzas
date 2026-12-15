# Modelo de datos

| Campo | Valor |
| --- | --- |
| Versión | 1.0 |
| Fecha | 2026-12-15 |
| Estado | Aprobado para implementación |
| Motor | SQLite (better-sqlite3) |
| ORM | Drizzle ORM + drizzle-kit |
| Moneda | Centavos enteros USD |

## 1. Principios

- Dinero en centavos enteros (`INTEGER`); porcentajes en puntos base enteros.
- Fechas de negocio como texto `YYYY-MM-DD`; meses como `YYYY-MM`;
  timestamps como ISO 8601 UTC en texto.
- Identificadores UUID v4 en texto, generados por la aplicación.
- Toda tabla de negocio incluye `user_id` o depende de una tabla que lo incluye.
- La deuda no tiene tabla propia: es un saldo negativo en el cierre de una
  categoría.
- Los meses cerrados son inmutables; la reapertura se registra, no se borra.

## 2. Diagrama entidad-relación

```mermaid
erDiagram
  users ||--o{ categories : tiene
  users ||--o{ incomes : registra
  users ||--o{ expenses : registra
  users ||--o{ month_closures : cierra
  users ||--o{ month_events : audita
  incomes ||--o{ income_allocations : reparte
  categories ||--o{ income_allocations : recibe
  categories ||--o{ expenses : clasifica
  month_closures ||--o{ month_category_balances : resume
  categories ||--o{ month_category_balances : saldo
```

## 3. Tablas

### 3.1 `users`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | TEXT | PK, UUID |
| `email` | TEXT | NOT NULL, UNIQUE, minúsculas, máx. 254 |
| `password_hash` | TEXT | NOT NULL, bcrypt costo 12 |
| `created_at` | TEXT | NOT NULL, ISO 8601 UTC |
| `updated_at` | TEXT | NOT NULL, ISO 8601 UTC |

Índices:

- `UNIQUE (email)`; se guarda normalizado a minúsculas.

No se almacenan tokens, sesiones ni contraseñas en claro.

### 3.2 `categories`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | TEXT | PK, UUID |
| `user_id` | TEXT | NOT NULL, FK `users(id)` ON DELETE CASCADE |
| `name` | TEXT | NOT NULL, 1..40, único por usuario sin distinguir mayúsculas |
| `position` | INTEGER | NOT NULL, CHECK `1..3` |
| `percentage_bp` | INTEGER | NOT NULL, CHECK `0..10000` |
| `created_at` | TEXT | NOT NULL |
| `updated_at` | TEXT | NOT NULL |

Índices y constraints:

- `UNIQUE (user_id, position)`.
- `CREATE UNIQUE INDEX categories_user_name_unique ON categories(user_id, name COLLATE NOCASE)`.
- `INDEX (user_id)`.
- CHECK: `length(trim(name)) BETWEEN 1 AND 40`.
- Exactamente 3 filas por usuario: invariante de servicio y prueba de
  integridad; no se puede expresar con un `CHECK` de fila.

La suma de `percentage_bp` por usuario MUST ser `10000`. Se valida en la
transacción de `PUT /api/categories` y en el registro. SQLite no permite un
trigger diferido por fila para la inserción inicial de 3 categorías, por lo que
la invariante se refuerza con validación de servicio y una consulta de
integridad periódica.

### 3.3 `incomes`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | TEXT | PK, UUID |
| `user_id` | TEXT | NOT NULL, FK `users(id)` ON DELETE CASCADE |
| `amount_cents` | INTEGER | NOT NULL, CHECK `1..9999999999` |
| `occurred_on` | TEXT | NOT NULL, `YYYY-MM-DD` |
| `year_month` | TEXT | NOT NULL, `YYYY-MM`, debe coincidir con `occurred_on` |
| `description` | TEXT | NULL, máx. 160 |
| `created_at` | TEXT | NOT NULL |
| `updated_at` | TEXT | NOT NULL |

Índices:

- `INDEX (user_id, year_month)`.
- `INDEX (user_id, occurred_on)`.
- CHECK: `year_month = substr(occurred_on, 1, 7)`.
- CHECK: `description IS NULL OR length(trim(description)) BETWEEN 1 AND 160`.

### 3.4 `income_allocations`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `income_id` | TEXT | FK `incomes(id)` ON DELETE CASCADE |
| `category_id` | TEXT | FK `categories(id)` ON DELETE RESTRICT |
| `percentage_bp` | INTEGER | NOT NULL, CHECK `0..10000` |
| `amount_cents` | INTEGER | NOT NULL, CHECK `>= 0` |

Constraints:

- `PRIMARY KEY (income_id, category_id)`.
- `INDEX (category_id)`.
- Invariante: las 3 filas de un ingreso suman `amount_cents` del ingreso y sus
  porcentajes suman `10000`. Se valida en el servicio.

### 3.5 `expenses`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | TEXT | PK, UUID |
| `user_id` | TEXT | NOT NULL, FK `users(id)` ON DELETE CASCADE |
| `category_id` | TEXT | NOT NULL, FK `categories(id)` ON DELETE RESTRICT |
| `amount_cents` | INTEGER | NOT NULL, CHECK `1..9999999999` |
| `occurred_on` | TEXT | NOT NULL, `YYYY-MM-DD` |
| `year_month` | TEXT | NOT NULL, `YYYY-MM`, coincide con `occurred_on` |
| `description` | TEXT | NULL, máx. 160 |
| `created_at` | TEXT | NOT NULL |
| `updated_at` | TEXT | NOT NULL |

Índices:

- `INDEX (user_id, year_month)`.
- `INDEX (user_id, category_id, year_month)`.
- CHECK: `year_month = substr(occurred_on, 1, 7)`.
- CHECK: `description IS NULL OR length(trim(description)) BETWEEN 1 AND 160`.
- La categoría MUST pertenecer al mismo `user_id`; se valida en el servicio
  (SQLite no puede imponer una FK compuesta contra `(id, user_id)` sin agregar
  una clave única compuesta). Se puede añadir `UNIQUE (id, user_id)` en
  `categories` y una FK compuesta si se desea reforzar.

### 3.6 `month_closures`

Una fila por usuario-mes. Representa el último cierre o la reapertura.

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | TEXT | PK, UUID |
| `user_id` | TEXT | NOT NULL, FK `users(id)` ON DELETE CASCADE |
| `year_month` | TEXT | NOT NULL, `YYYY-MM` |
| `status` | TEXT | NOT NULL, CHECK `status IN ('closed','reopened')` |
| `is_provisional` | INTEGER | NOT NULL DEFAULT 0, CHECK `0/1` |
| `closed_at` | TEXT | NULL, ISO UTC |
| `reopened_at` | TEXT | NULL, ISO UTC |
| `recalculated_at` | TEXT | NULL, ISO UTC |
| `created_at` | TEXT | NOT NULL |
| `updated_at` | TEXT | NOT NULL |

Constraints:

- `UNIQUE (user_id, year_month)`.
- CHECK: `status = 'reopened' OR closed_at IS NOT NULL`.
- CHECK: `status = 'closed' OR is_provisional = 0`.
- `is_provisional = 1` solo cuando `status = 'closed'` y existe un mes anterior
  abierto que afecta la cadena.

Estados:

| `status` | Significado |
| --- | --- |
| `closed` | Cierre activo; el mes es inmutable salvo reapertura. |
| `reopened` | El mes está abierto; el cierre anterior queda como historia. |

Un mes abierto sin cierre previo simplemente no tiene fila. La API expone
`open` para una fila `reopened` o sin fila, y `closed` o `closed_provisional`
para una fila `closed` según `is_provisional`.

### 3.7 `month_category_balances`

Resumen por categoría de un cierre. Es la fuente del dashboard de meses
cerrados y del arrastre.

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `closure_id` | TEXT | FK `month_closures(id)` ON DELETE CASCADE |
| `category_id` | TEXT | FK `categories(id)` ON DELETE RESTRICT |
| `percentage_bp` | INTEGER | NOT NULL, CHECK `0..10000` |
| `carry_in_cents` | INTEGER | NOT NULL, firmado |
| `assigned_cents` | INTEGER | NOT NULL, CHECK `>= 0` |
| `spent_cents` | INTEGER | NOT NULL, CHECK `>= 0` |
| `closing_balance_cents` | INTEGER | NOT NULL, firmado |

Constraints:

- `PRIMARY KEY (closure_id, category_id)`.
- `INDEX (category_id)`.
- CHECK: `closing_balance_cents = carry_in_cents + assigned_cents - spent_cents`.
- La deuda y el sobrante se derivan en consulta:
  `debt = max(0, -closing_balance_cents)`,
  `surplus = max(0, closing_balance_cents)`.
- No se almacena `debt_cents` para evitar redundancia inconsistente.
- Si el cierre está `reopened`, sus balances históricos se conservan pero no se
  usan para el dashboard; se actualizan al volver a cerrar.

### 3.8 `month_events`

Auditoría de cierres, reaperturas y recálculos.

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | TEXT | PK, UUID |
| `user_id` | TEXT | NOT NULL, FK `users(id)` ON DELETE CASCADE |
| `year_month` | TEXT | NOT NULL, `YYYY-MM` |
| `type` | TEXT | NOT NULL, CHECK `IN ('auto_close','manual_close','reopen','recalculate')` |
| `reason` | TEXT | NULL, máx. 200 |
| `metadata_json` | TEXT | NULL, JSON válido |
| `created_at` | TEXT | NOT NULL |

Índices y constraints:

- `INDEX (user_id, year_month, created_at)`.
- CHECK: `reason IS NULL OR length(trim(reason)) <= 200`.
- CHECK: `metadata_json IS NULL OR json_valid(metadata_json)`.

Los eventos no se actualizan ni se eliminan. `metadata_json` no contiene secretos
ni datos personales.

## 4. Reglas de integridad

### 4.1 Invariantes

| ID | Invariante | Verificación |
| --- | --- | --- |
| INV-01 | 3 categorías por usuario | `GROUP BY user_id HAVING COUNT(*) = 3` |
| INV-02 | Suma de porcentajes = 10000 | `HAVING SUM(percentage_bp) <> 10000` |
| INV-03 | Asignaciones de un ingreso suman su monto | `JOIN ... GROUP BY income_id HAVING SUM(amount_cents) <> amount_cents` |
| INV-04 | Porcentajes de asignaciones suman 10000 | consulta de integridad |
| INV-05 | `closing = carry_in + assigned - spent` | CHECK de tabla |
| INV-06 | `carry_in` = saldo del mes relevante anterior (cierre o saldo vivo) | consulta de integridad |
| INV-07 | Un cierre activo por usuario-mes | UNIQUE |
| INV-08 | Sin movimientos en meses cerrados | validación de servicio y pruebas |
| INV-09 | Sin montos negativos | CHECK |
| INV-10 | Deuda no neteada | cálculo por categoría, nunca `SUM` algebraicamente para deuda |

### 4.2 Consultas de integridad

```sql
-- Porcentajes por usuario
SELECT user_id
FROM categories
GROUP BY user_id
HAVING SUM(percentage_bp) <> 10000 OR COUNT(*) <> 3;

-- Asignaciones por ingreso
SELECT i.id
FROM incomes i
JOIN income_allocations a ON a.income_id = i.id
GROUP BY i.id
HAVING SUM(a.amount_cents) <> i.amount_cents
    OR SUM(a.percentage_bp) <> 10000;

-- Cierres con fórmula rota
SELECT closure_id, category_id
FROM month_category_balances
WHERE closing_balance_cents <> carry_in_cents + assigned_cents - spent_cents;
```

### 4.3 Arrastre

El `carry_in` de un mes `m` proviene del **mes relevante anterior**: el mes más
reciente `< m` con al menos un ingreso, un gasto o un cierre. Los meses vacíos se
ignoran.

1. Buscar el último cierre anterior:

```sql
SELECT year_month
FROM month_closures
WHERE user_id = ? AND year_month < ?
ORDER BY year_month DESC
LIMIT 1;
```

2. Buscar el último mes con movimientos:

```sql
SELECT MAX(ym) AS ym
FROM (
  SELECT year_month AS ym FROM incomes
  WHERE user_id = ? AND year_month < ?
  UNION ALL
  SELECT year_month AS ym FROM expenses
  WHERE user_id = ? AND year_month < ?
);
```

3. Tomar el mayor de ambos. Si no existe, `carry_in = 0` para las tres
   categorías.

4. Si ese mes tiene `status = 'closed'`, usar sus
   `month_category_balances.closing_balance_cents`, aunque el cierre sea
   provisional.

5. Si ese mes está abierto (sin cierre o con `status = 'reopened'`), calcular su
   saldo en vivo de forma recursiva:
   `carry_in + assigned - spent`, donde `assigned` y `spent` salen de sus
   ingresos y gastos.

El cálculo completo es de servicio, no una única consulta SQL. No se requieren
cierres de meses vacíos (BR-DEU-04). Un mes abierto intermedio no se salta: su
saldo en vivo alimenta al siguiente.

## 5. Transacciones y concurrencia

- `better-sqlite3` en modo síncrono; una conexión por proceso.
- `PRAGMA foreign_keys = ON`, `journal_mode = WAL`, `busy_timeout = 5000`,
  `synchronous = NORMAL`.
- Cierre y reapertura: `BEGIN IMMEDIATE` para bloquear escrituras y recalcular
  la cadena de forma consistente.
- Cambio de porcentajes: transacción única que actualiza 3 categorías y
  recalcula asignaciones de meses abiertos.
- Alta de ingreso: transacción que inserta ingreso + 3 asignaciones.
- Alta de gasto: transacción de una fila, seguida del recálculo provisional de
  cierres posteriores si existen.
- Un fallo en cualquier paso revierte toda la operación.
- El cierre repetido se resuelve por `UNIQUE (user_id, year_month)` y
  verificación de estado dentro de la transacción.

## 6. Migraciones

- El esquema se define en `server/database/schema.ts` con Drizzle.
- `npm run db:generate` genera SQL en `server/database/migrations/`.
- `npm run db:migrate` aplica migraciones pendientes.
- Las migraciones se versionan en Git; la base `data/finanzas.db` no.
- Antes de migrar en producción: checkpoint WAL y copia del archivo.
- No se editan migraciones ya aplicadas; se agrega una nueva.
- Los cambios incompatibles requieren migración con copia de datos y prueba de
  integridad.

## 7. Datos iniciales y seed

- El registro crea las 3 categorías iniciales en la misma transacción:
  `Necesidades` 5000 bp, `Gustos` 3000 bp, `Ahorro` 2000 bp.
- No se crean ingresos, gastos ni cierres.
- Un seed de desarrollo es opcional, vive fuera de producción y no se commitea
  con datos personales.

## 8. Retención y borrado

- Ingresos y gastos se eliminan físicamente solo en meses abiertos.
- Los cierres y eventos se conservan para auditoría; la reapertura cambia
  `status` y agrega un evento.
- El borrado de un usuario (no expuesto en el MVP) elimina en cascada sus
  categorías, ingresos, gastos, cierres y eventos.
- No se almacenan datos personales más allá del email.

## 9. Trazabilidad

| Tabla | Reglas |
| --- | --- |
| `users` | BR-AUT-01..05 |
| `categories` | BR-CAT-01..07 |
| `incomes`, `income_allocations` | BR-INC-01..07, BR-VAL-04 |
| `expenses` | BR-GAS-01..05 |
| `month_closures`, `month_category_balances` | BR-CIE-01..07, BR-DEU-01..05 |
| `month_events` | BR-REA-01..06, auditoría |
