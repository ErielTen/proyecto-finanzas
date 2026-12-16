# Reporte Task 6 — Pruebas API de cierre, deuda y aislamiento

## Estado

Pruebas ampliadas en `feat/8-cierre` para #8. No se modificó código de producción: los casos cubiertos pasaron en la ejecución focalizada y en la verificación secuencial completa. Lint, typecheck, 94 pruebas Node, 5 pruebas UI y build concluyeron correctamente. El build emitió advertencias deprecadas y de tiempos de plugins, sin fallar.

## Cambios

- `tests/unit/closure.test.ts`: verifica fórmula del cierre en centavos, deuda y sobrante separados, pago de deuda por categoría, persistencia al gastar todo el asignado y arrastre positivo.
- `tests/api/months.test.ts`: amplía integración SQLite temporal y API para cálculo/cierre real, deuda pagada y persistente por varios meses, meses vacíos, inmutabilidad, atomicidad, fechas futuras, montos inválidos, mes malformado, concurrencia/idempotencia y mes actual abierto en el último día.
- No se encontró un defecto del cierre que justificara modificar producción.

## Matriz de trazabilidad

| Criterio | Prueba(s) | Evidencia / brecha |
| --- | --- | --- |
| AC-CIE-01 | `closure.test.ts`; integración `POST /api/months/:month/close` | Fórmula, saldos por categoría y 3 balances persistidos. |
| AC-CIE-02 | `POST .../close exige JSON y confirmación`; altas de ingreso/gasto tras cierre | Sin confirmación no cierra; tras confirmar, movimientos del mes cerrado devuelven `409 MONTH_CLOSED`. |
| AC-CIE-03 | idempotencia de `closeMonth`; cierres API concurrentes | Misma respuesta, un cierre y tres balances. |
| AC-CIE-04 | bloqueo cronológico en servicio de meses | Mes posterior bloqueado hasta cerrar el mes previo con movimientos; comprueba el arrastre. |
| AC-CIE-05 | cierre manual vacío y ausencia de cierre intermedio | El mes vacío no se cierra por sí solo; se permite cierre manual y usa el saldo del último cierre. |
| AC-CIE-06 | trigger SQLite falla al insertar balance | Reversión total, cero cierres/balances y mes permanece abierto. |
| AC-DEU-01 | cierre API con sobregiro | Deuda de 10,000 centavos solo en categoría 1. |
| AC-DEU-02 | cierre de mes siguiente con gasto que cubre deuda | Saldo positivo tras pago; deuda queda en cero y las otras categorías preservan sobrante. |
| AC-DEU-03 | servicio y cierre en varios meses | La deuda permanece durante varios cierres si se gasta todo lo asignado. |
| AC-DEU-04 | cierre vacío posterior al cierre con sobrante | El `carryInCents` conserva el sobrante en la misma categoría. |
| AC-DEU-05 | pruebas puras de cierres y totales | `debtCents` y `surplusCents` se calculan por separado y no se netean. |
| AC-MES-02 | integración de ingreso y gasto con fecha futura | `422 FUTURE_DATE`, sin movimientos persistidos. |
| AC-MES-04 | `getMonth`/`listMonths` con reloj simulado al último día | El período actual permanece abierto y no se crean cierres automáticos. |
| AC-VAL-01 | integración API de ingresos/gastos | Cero, negativo, decimal, fuera de rango y texto devuelven `422 VALIDATION_ERROR`; sin filas escritas. |
| AC-VAL-03 | rutas de meses con selector `YYYY-M` malformado | `400 BAD_REQUEST`. Los endpoints de meses no reciben un UUID; la validación de UUID de recursos está cubierta en las suites de ingresos/gastos. |
| AC-AUTH-03 | consulta mensual mientras otros usuarios tienen cierre/movimientos | Se valida no revelar actividad ajena y devolver el estado del período propio. **Brecha documental:** el criterio vigente literalmente exige 404 para “un mes del usuario B”, pero la ruta solo recibe `YYYY-MM` y el comportamiento aprobado previamente para #8 responde el mes propio vacío (`200 open`) para evitar un oráculo de actividad. La interpretación solicitada se aplicó a la prueba, pero falta que requisitos actualice/aclare el texto de AC-AUTH-03; no hay endpoint de cierre por ID que permita comprobar un 404 de recurso de cierre ajeno. |

## Verificación

- `npx vitest run tests/unit/closure.test.ts tests/api/months.test.ts` — 2 archivos, 28 pruebas aprobadas.
- `npm run lint` — correcto.
- `npm run typecheck` — correcto.
- `npm run test` — 12 archivos y 94 pruebas aprobadas; suite UI: 1 archivo y 5 pruebas aprobadas.
- `npm run build` — correcto (Nuxt build completo); advertencias no bloqueantes: `css.devSourcemap` deprecado y tiempos de callbacks de plugins.
- `npm run lint && npm run typecheck && npm run test && npm run build` — secuencia completa correcta.
- Cobertura porcentual — no configurada en los scripts de `package.json`.
- `.github/workflows/ci.yml` — el job ejecuta lint, typecheck y pruebas cuando existe `package.json`; el preflight no simula éxito cuando falta.

## Defectos y riesgos

- No se reprodujeron defectos en los cálculos de cierre/deuda cubiertos, ni se requirió cambio de producción.
- Pendiente editorial/contractual: solicitar a requisitos que precise AC-AUTH-03 para el recurso mensual no direccionable por ID, sin introducir el oráculo de actividad ajena.

## Commits y registro

- Commit de pruebas: `b1066cd test(cierre): cubre cierres y deuda` (`Refs #8`).
- Registro `specs/ai-log.md`: AI-024 agregado con el hash del commit de pruebas.
