# Modelo de datos

| Campo | Valor |
| --- | --- |
| Versión | 1.1 |
| Fecha | 2026-12-15 |
| Estado | Aprobado para MVP; Versión 2 documentada |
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
- En el MVP, un mes cerrado es inmutable. No hay reapertura, cascada ni cierres
  provisionales.
- La tabla `month_events` es Versión 2. No existe en el esquema del MVP.
- El servidor MCP de IA abre la base en modo `readonly` y nunca escribe.

## 2. Diagrama entidad-relación (MVP)

```mermaid
erDiagram
  users ||--o{ categories : tiene
  users ||--o{ incomes : registra
  users ||--o{ expenses : registra
  users ||--o{ month_closures : cierra
  incomes ||--o{ income_allocations : reparte
  categories ||--o{ income_allocations : recibe
  categories ||--o{ expenses : clasifica
  month_closures ||--o{ month_category_balances : resume
  categories ||--o{ month_category_balances : saldo
```

## 3. Tablas del MVP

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

Cambiar `percentage_bp` no modifica `income_allocations` existentes. Los ingresos
nuevos guardan los porcentajes vigentes.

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
- Los porcentajes son los usados al crear el ingreso; no se actualizan cuando
  cambian los porcentajes del usuario.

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

Un cierre manual e inmutable por usuario-mes. No hay estados `reopened` ni
`provisional` en el MVP.

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `id` | TEXT | PK, UUID |
| `user_id` | TEXT | NOT NULL, FK `users(id)` ON DELETE CASCADE |
| `year_month` | TEXT | NOT NULL, `YYYY-MM` |
| `closed_at` | TEXT | NOT NULL, ISO UTC |
| `created_at` | TEXT | NOT NULL |

Constraints:

- `UNIQUE (user_id, year_month)`.
- Un cierre no se actualiza ni se elimina en el MVP.
- No se puede crear un cierre si existe un mes anterior con movimientos y sin
  cierre; se valida en el servicio (BR-CIE-03).
- No se puede cerrar un mes futuro; se valida en el servicio.

Un mes abierto sin cierre simplemente no tiene fila. La API expone `open` o
`closed`.

### 3.7 `month_category_balances`

Resumen por categoría de un cierre. Es la fuente del dashboard de meses
cerrados y del arrastre.

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `closure_id` | TEXT | FK `month_closures(id)` ON DELETE CASCADE |
| `category_id` | TEXT | FK `categories(id)` ON DELETE RESTRICT |
| `percentage_bp` | INTEGER | NOT NULL, CHECK `0..10000`; porcentaje vigente al cierre, informativo |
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
- `percentage_bp` es el porcentaje vigente de la categoría al cerrar, solo para
  referencia. No se usa para recalcular: las asignaciones reales están en
  `income_allocations` y pueden tener porcentajes históricos distintos.
- Los balances de un cierre son inmutables en el MVP.

## 4. Reglas de integridad

### 4.1 Invariantes

| ID | Invariante | Verificación |
| --- | --- | --- |
| INV-01 | 3 categorías por usuario | `GROUP BY user_id HAVING COUNT(*) = 3` |
| INV-02 | Suma de porcentajes = 10000 | `HAVING SUM(percentage_bp) <> 10000` |
| INV-03 | Asignaciones de un ingreso suman su monto | `JOIN ... GROUP BY income_id HAVING SUM(amount_cents) <> amount_cents` |
| INV-04 | Porcentajes de asignaciones suman 10000 | consulta de integridad |
| INV-05 | `closing = carry_in + assigned - spent` | CHECK de tabla |
| INV-06 | `carry_in` = saldo del último cierre anterior; 0 si no existe | consulta de integridad |
| INV-07 | Un cierre por usuario-mes | UNIQUE |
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

-- Meses con movimientos sin cierre
SELECT ym
FROM (
  SELECT year_month AS ym FROM incomes WHERE user_id = ?
  UNION
  SELECT year_month AS ym FROM expenses WHERE user_id = ?
)
WHERE NOT EXISTS (
  SELECT 1 FROM month_closures c
  WHERE c.user_id = ? AND c.year_month = ym
);
```

### 4.3 Arrastre

El `carry_in` de un mes `m` proviene del **último cierre anterior**:

```sql
SELECT year_month
FROM month_closures
WHERE user_id = ? AND year_month < ?
ORDER BY year_month DESC
LIMIT 1;
```

- Si no existe, `carry_in = 0` para las tres categorías.
- Si existe, se usan sus `month_category_balances.closing_balance_cents`.
- Los meses sin movimientos y sin cierre se ignoran.
- No se usa el saldo en vivo de un mes abierto; eso es Versión 2 (BR-DIS-05).
- Antes del dashboard o del cierre de `m`, se verifica que no exista un mes
  anterior con movimientos y sin cierre. Si existe, `409 MONTH_STATE_CONFLICT`.

### 4.4 MCP de solo lectura

El servidor MCP abre SQLite con `readonly: true` y usa `FINANZAS_USER_ID` para
filtrar. No ejecuta `INSERT`, `UPDATE`, `DELETE`, `CREATE`, `ALTER` ni `DROP`.
La herramienta `get_month_summary` reutiliza las mismas consultas y funciones de
dominio que el dashboard para no divergir.

## 5. Transacciones y concurrencia

- `better-sqlite3` en modo síncrono; una conexión por proceso.
- `PRAGMA foreign_keys = ON`, `journal_mode = WAL`, `busy_timeout = 5000`,
  `synchronous = NORMAL`.
- Cierre: `BEGIN IMMEDIATE` para verificar meses pendientes y escribir el cierre
  con sus tres balances de forma atómica.
- Cambio de porcentajes: transacción única que actualiza las 3 categorías; no
  toca asignaciones existentes.
- Alta de ingreso: transacción que inserta ingreso + 3 asignaciones.
- Alta de gasto: transacción de una fila.
- Un fallo en cualquier paso revierte toda la operación.
- El cierre repetido se resuelve por `UNIQUE (user_id, year_month)` y
  verificación dentro de la transacción.

## 6. Migraciones

- El esquema se define en `server/database/schema.ts` con Drizzle.
- `npm run db:generate` genera SQL en `server/database/migrations/`.
- `npm run db:migrate` aplica migraciones pendientes.
- Las migraciones se versionan en Git; la base `data/finanzas.db` no.
- Antes de migrar en producción: checkpoint WAL y copia del archivo.
- No se editan migraciones ya aplicadas; se agrega una nueva.
- Los cambios incompatibles requieren migración con copia de datos y prueba de
  integridad.
- La migración de Versión 2 agrega `month_events` y columnas de reapertura; no se
  crea en el MVP.

## 7. Datos iniciales y seed

- El registro crea las 3 categorías iniciales en la misma transacción:
  `Necesidades` 5000 bp, `Gustos` 3000 bp, `Ahorro` 2000 bp.
- No se crean ingresos, gastos ni cierres.
- Un seed de desarrollo es opcional, vive fuera de producción y no se commitea
  con datos personales.

## 8. Retención y borrado

- Ingresos y gastos se eliminan físicamente solo en meses abiertos.
- Los cierres y sus balances se conservan; no se reabren ni se editan en el MVP.
- El borrado de un usuario (no expuesto en el MVP) elimina en cascada sus
  categorías, ingresos, gastos, cierres y balances.
- No se almacenan datos personales más allá del email.
- El repositorio es público: los seeds, fixtures y ejemplos usan datos ficticios.

## 9. Versión 2 (fuera del MVP)

No se implementa sin issue, migración y pruebas propias.

### 9.1 Columnas futuras de `month_closures`

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| `status` | TEXT | CHECK `IN ('closed','reopened')` |
| `is_provisional` | INTEGER | CHECK `0/1`; solo `closed` |
| `reopened_at` | TEXT | NULL, ISO UTC |
| `recalculated_at` | TEXT | NULL, ISO UTC |

Estas columnas permiten reapertura, cierres provisionales y recálculo en cascada.
La migración debe preservar los cierres existentes como `closed` y
`is_provisional = 0`.

### 9.2 `month_events`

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

### 9.3 Arrastre desde mes abierto

La Versión 2 puede calcular el arrastre desde el saldo en vivo del último mes
relevante anterior, incluso si está abierto, y marcar el resultado como
`provisional` (BR-DIS-05).

## 10. Trazabilidad

### MVP

| Tabla | Reglas |
| --- | --- |
| `users` | BR-AUT-01..05 |
| `categories` | BR-CAT-01..07, BR-INC-01..07 |
| `incomes`, `income_allocations` | BR-INC-01..07, BR-VAL-04 |
| `expenses` | BR-GAS-01..05 |
| `month_closures`, `month_category_balances` | BR-CIE-01..05, BR-DIS-01..04, BR-DEU-01..05 |
| Lectura MCP | BR-IA-01..06 |

### Versión 2

| Tabla | Reglas |
| --- | --- |
| `month_closures` (columnas nuevas) | BR-REA-01..06, BR-CIE-06..07 |
| `month_events` | BR-EVT-01, BR-REA-01..06 |
