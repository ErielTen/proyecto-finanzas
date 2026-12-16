# Reporte Task 3 — Servicio de meses, arrastre y cierre atómico

- Issue: #8
- Rama: `feat/8-cierre`
- Estado: Task 3 implementado y verificado; rutas HTTP pendientes del Task 4.

## Cambios

- `server/services/months.ts`: agrega listado y detalle de meses, validación de mes/futuro, detección cronológica de movimientos pendientes, arrastre desde el último cierre anterior, cierre idempotente y escritura atómica con `withImmediateTransaction` (`BEGIN IMMEDIATE`). El cierre persiste un encabezado y exactamente tres balances usando centavos enteros y la fórmula de dominio por categoría.
- `tests/api/months.test.ts`: pruebas de integración directa del servicio con SQLite para cálculo/deuda aislada, idempotencia, orden cronológico, carry-in, mes vacío, aislamiento por usuario y rollback atómico.

## Criterios

- Cubiertos por el servicio y pruebas: `AC-CIE-01`, `AC-CIE-03` a `AC-CIE-06`; `AC-DEU-01` a `AC-DEU-05` en cálculo por categoría, arrastre, pago/persistencia de deuda y ausencia de neteo; aislamiento de datos por `user_id`.
- `AC-CIE-02` queda parcial: el servicio conserva la compatibilidad con `isMonthClosed`/`assertMonthOpen`, pero validación de `confirm: true` y respuestas HTTP de mutaciones requieren las rutas del Task 4, expresamente fuera del alcance de este cambio.

## Verificación

- RED: `npm run test:api -- tests/api/months.test.ts` falló inicialmente como se esperaba porque `closeMonth` y `getMonth` aún no estaban exportados.
- GREEN focalizado: `npx vitest run tests/api/months.test.ts` — 8 pruebas aprobadas.
- `npm run lint` — sin errores.
- `npm run typecheck` — sin errores.
- `npm run test:api -- tests/api/months.test.ts` — 6 archivos y 51 pruebas aprobadas.

Las pruebas del archivo usan llamadas directas al servicio y SQLite en lugar de HTTP porque las rutas de meses pertenecen al Task 4 y no se implementan aquí. No se agregaron endpoints ni UI.

## Riesgos y pendientes

- Pruebas HTTP de confirmación, concurrencia de solicitudes, inmutabilidad desde los endpoints de ingresos/gastos y autenticación de rutas quedan para el Task 4. La transacción inmediata y la idempotencia están implementadas en el servicio.
- La consulta de lista calcula deuda/sobrante de meses abiertos con la fórmula de saldo vigente y usa carry-in del último cierre anterior; no modifica ni cierra meses automáticamente.
