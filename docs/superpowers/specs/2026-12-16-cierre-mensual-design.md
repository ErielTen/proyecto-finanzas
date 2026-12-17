# Diseño: cierre mensual, deuda y arrastre

## 1. Objetivo

Implementar el issue #8 del MVP: cierre manual de un mes con confirmación, cálculo por categoría, persistencia atómica del cierre y sus tres balances, arrastre firmado al mes siguiente e inmutabilidad del mes cerrado.

## 2. Alcance aprobado

Incluye:

- `GET /api/months?limit=12`.
- `GET /api/months/:month`.
- `POST /api/months/:month/close`.
- Dominio de cierre para `closing = carryIn + assigned - spent` por categoría.
- Validación de orden cronológico y meses anteriores con movimientos sin cierre.
- Persistencia inmediata y atómica de `month_closures` y tres filas de `month_category_balances`.
- Idempotencia al cerrar un mes ya cerrado.
- Bloqueo de ingresos y gastos en meses cerrados, ya existente y completado mediante los servicios de movimientos.
- Página `/months` con estado, balances y confirmación explícita.
- Pruebas unitarias, API y UI verificables.

Fuera de alcance:

- Reapertura.
- Cierre automático.
- Cierres provisionales.
- Recálculo en cascada.
- `month_events`.
- Pago manual, intereses o mora.
- Exportación o historial avanzado.

## 3. Arquitectura

El cierre seguirá las capas actuales:

- Esquemas Zod en `server/schemas/` validan `confirm` y meses.
- Servicios en `server/services/months.ts` coordinan cálculos y persistencia.
- Utilidades en `shared/domain/` calculan métricas puras sin base de datos.
- Endpoints Nitro exponen el contrato REST y delegan al servicio.
- Drizzle/SQLite persiste dentro de una transacción `BEGIN IMMEDIATE`.
- La página Vue consulta los endpoints y confirma la acción antes de enviarla.

No se añade lógica contable a la vista.

## 4. Cálculo del cierre

Para cada una de las tres categorías del usuario:

- `assignedCents`: suma de `income_allocations.amount_cents` de ingresos del mes y categoría.
- `spentCents`: suma de `expenses.amount_cents` del mes y categoría.
- `carryInCents`: saldo firmado del último cierre anterior al mes. Si no existe cierre anterior, `0`.
- `closingBalanceCents = carryInCents + assignedCents - spentCents`.
- `debtCents = max(0, -closingBalanceCents)`.
- `surplusCents = max(0, closingBalanceCents)`.

El `percentageBp` guardado en `month_category_balances` es el porcentaje vigente de la categoría al cerrar y es informativo. No se usa para recalcular las asignaciones históricas ni el cierre.

Los totales informativos no netean deuda y sobrante entre categorías.

## 5. Contrato REST

### `GET /api/months?limit=12`

Devuelve los meses con cierre o movimientos y el mes actual, máximo 24 meses. `limit` inválido responde `422 VALIDATION_ERROR`.

### `GET /api/months/:month`

Devuelve estado `open | closed`, `canClose`, cierre existente o `null` y fecha futura `422 FUTURE_MONTH`.

`canClose` es verdadero solo si el mes no es futuro, está abierto y no existen meses anteriores con movimientos sin cierre.

### `POST /api/months/:month/close`

Exige `{ confirm: true }`:

- Sin confirmación o valor distinto: `422 CONFIRMATION_REQUIRED`.
- Mes futuro: `422 FUTURE_MONTH`.
- Mes ya cerrado: devuelve `200` con el cierre existente sin modificarlo.
- Mes anterior con movimientos sin cerrar: `409 MONTH_STATE_CONFLICT`.
- Mes abierto válido: crea el cierre y tres balances en una sola transacción inmediata.

La lista de meses cerrados es inmutable. Las altas, ediciones y eliminaciones de ingresos/gastos con fecha en un mes cerrado siguen respondiendo `409 MONTH_CLOSED`.

## 6. Persistencia y transacción

Al cerrar:

1. Bloquear inmediatamente la base SQLite.
2. Releer dentro de la transacción si el mes ya tiene cierre.
3. Validar que el mes no sea futuro y que no tenga meses anteriores pendientes con movimientos.
4. Calcular el arrastre desde el último cierre anterior.
5. Insertar `month_closures`.
6. Insertar exactamente tres filas en `month_category_balances`.

Si falla cualquier operación, la transacción revierte el cierre completo y el mes permanece abierto.

La idempotencia se aplica dentro de la transacción: una segunda llamada devuelve la consulta del cierre existente sin escribir ni cambiar datos.

## 7. Orden cronológico

Los meses anteriores con ingresos o gastos se consideran pendientes. Un cierre futuro queda bloqueado mientras exista alguno abierto. No se cierran automáticamente.

Ejemplo:

- Enero abierto con movimientos.
- Febrero abierto con movimientos.
- Intentar cerrar febrero: `409 MONTH_STATE_CONFLICT`.
- Cerrar enero primero.
- Cerrar febrero: usa el saldo de enero como `carry_in`.

Un mes sin movimientos no requiere cierre previo y no bloquea. El siguiente cierre usa el último cierre anterior con saldo.

## 8. UI `/months`

La página debe:

- Mostrar el mes seleccionado y su estado.
- Mostrar si puede cerrarse y por qué no puede.
- Mostrar asignado, gastado, arrastre, disponible y deuda por las tres categorías.
- Mostrar totales informativos.
- Pedir confirmación antes de ejecutar el cierre.
- Deshabilitar el botón durante la petición.
- Mostrar errores uniformes sin exponer detalles internos.
- No recalcular ni persistir saldos en el navegador.

## 9. Pruebas

Pruebas unitarias:

- Fórmula de cierre por categoría.
- Deuda y sobrante sin neteo.
- Último cierre anterior y ausencia de cierre.
- Mes vacío: cierre permitido o no crea fila si no se solicita.

Pruebas API:

- AC-CIE-01: cálculo `-10000 / +10000 / +10000` y atomicidad.
- AC-CIE-02: confirmación requerida y mes cerrado inmutable.
- AC-CIE-03: idempotencia sin duplicados ni cambios.
- AC-CIE-04: orden cronológico.
- AC-CIE-05: mes vacío permitido cuando se solicita, sin cierre automático.
- AC-CIE-06: falla escrita de balance revierte todo.
- AC-DEU-01..05: deuda persistente, descuento del mes siguiente, sobrante y sin neteo.
- AC-AUTH-03: recursos ajenos `404`.
- AC-VAL-03: UUID no aplica a meses, pero meses mal formados responden `400`.
- AC-MES-03: formato de mes inválido.
- AC-MES-04: el mes actual no se cierra automáticamente.

Pruebas adicionales:

- Aislamiento por `user_id`.
- Mes cerrado existente devuelto sin recalcular.
- Mes futuro `422 FUTURE_MONTH`.
- `limit` fuera de `1..24` con `422 VALIDATION_ERROR`.
- Concurrencia: dos cierres simultáneos producen un único cierre con el mismo id y saldos.

## 10. Riesgos y mitigaciones

- Cierre parcial: mitigado por transacción inmediata y rollback automático.
- Cierre fuera de orden: validación dentro de la transacción sobre movimientos anteriores.
- Recalculación incorrecta: pruebas con arrastres positivos, negativos y cero.
- Alteración de mes cerrado: verificaciones existentes en ingresos/gastos y tests API adicionales.
- Carrera concurrente: transacción inmediata y una fila única por `user_id, year_month`.

## 11. Criterios de terminado

- Todos los endpoints cumplen el contrato y errores especificados.
- Los tres balances cumplen la fórmula y el CHECK.
- El cierre es idempotente, atómico y inmuteable.
- El arrastre usa solo el último cierre anterior.
- Lint, typecheck y pruebas pasan.
- CI del PR pasa.
- `CHANGELOG.md` y `specs/ai-log.md` se actualizan.
