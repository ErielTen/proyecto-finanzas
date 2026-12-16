# Reporte Task 1 — Dominio puro del cierre

## Estado

Implementado en la rama `feat/8-cierre`, issue #8. No se implementaron tareas posteriores del plan.

## Requisitos y criterios cubiertos

- `AC-CIE-01` (dominio): calcula el saldo de cierre a partir de arrastre, asignación y gasto.
- `AC-DEU-01`, `AC-DEU-03` y `AC-DEU-05` (dominio): deriva deuda/sobrante a partir del saldo firmado y suma esos valores por categoría sin compensarlos entre sí.
- Se añadieron `CategoryCloseValues`, `CategoryCloseResult`, `calculateCategoryClose` y `sumCloseTotals`, siguiendo los tipos y fórmulas exactos del brief.

Los criterios de persistencia, orden cronológico, idempotencia, atomicidad, API y UI no forman parte de Task 1 y quedan pendientes para tareas posteriores.

## Archivos

- `shared/domain/money.ts`: añadido el cálculo puro de cierre por categoría y la suma de totales.
- `tests/unit/closure.test.ts`: añadidas tres pruebas para cierre, agregación sin neteo y pago de deuda con disponible positivo.

## TDD y verificación

1. **Rojo:** `npm run test:unit -- tests/unit/closure.test.ts` — falló como se esperaba porque `calculateCategoryClose` aún no era exportada; las 3 pruebas nuevas fallaron y las 22 pruebas existentes pasaron.
2. **Verde:** `npm run test:unit -- tests/unit/closure.test.ts` — pasó: 5 archivos, 25 pruebas.
3. `npm run lint` — pasó sin errores.
4. `npm run typecheck` — pasó sin errores.

## Decisiones

- Se mantuvieron exactamente los campos y las operaciones aritméticas enteras definidos por el brief. No se añadieron validaciones ni reglas de negocio adicionales.
- Los totales de deuda y sobrante son sumas de valores de categoría; no se netean entre categorías.

## Riesgos y deuda técnica

- Los valores de entrada usan `number`, según el tipo exacto aprobado en el brief; la validez de entradas se debe garantizar en capas de validación posteriores. No se incorporaron comprobaciones adicionales en este dominio acotado.
- Esta tarea solo verifica la fórmula en pruebas de dominio; el guardado transaccional y la integración del cierre quedan fuera de alcance.

## Commit

Pendiente al redactar este reporte. Commit previsto: `feat(cierre): agrega dominio de balances` con pie `Refs #8`.
