# Criterios de aceptación

| Campo | Valor |
| --- | --- |
| Versión | 1.0 |
| Fecha | 2026-12-15 |
| Estado | Aprobado |
| Formato | Dado / Cuando / Entonces |
| Convención | Montos en centavos; porcentajes en puntos base |

## 0. Uso

- Cada criterio tiene un ID `AC-*` y referencia sus reglas `BR-*`.
- Un issue solo se cierra cuando todos sus `AC-*` están verificados.
- Los criterios de dominio y API MUST tener prueba automatizada. Los de UI y
  proceso pueden verificarse manualmente y quedar registrados en el PR.
- Los ejemplos usan USD y la zona `America/Panama`.

## 1. Autenticación

### AC-AUTH-01 — Registro con datos iniciales

**Dado** un email no registrado y una contraseña de 8 a 72 caracteres,
**Cuando** el usuario se registra,
**Entonces** se crea la cuenta, se crean exactamente 3 categorías
(`Necesidades` 50%, `Gustos` 30%, `Ahorro` 20%), se inicia sesión con cookie
`HttpOnly` y la respuesta es `201`.

### AC-AUTH-02 — Login y logout

**Dado** un usuario registrado,
**Cuando** inicia sesión con credenciales correctas,
**Entonces** recibe una cookie de sesión válida y `GET /api/auth/me` devuelve su
usuario. **Cuando** hace logout, **Entonces** la cookie se elimina y las rutas
protegidas responden `401`.

### AC-AUTH-03 — Aislamiento entre usuarios

**Dado** dos usuarios con datos propios,
**Cuando** el usuario A intenta leer, editar o eliminar un ingreso, gasto,
categoría o mes del usuario B,
**Entonces** la API responde `404 NOT_FOUND` y no revela la existencia del
recurso.

### AC-AUTH-04 — Contraseñas seguras

**Dado** un registro o login,
**Cuando** se inspecciona la base y los logs,
**Entonces** la contraseña no aparece en claro, el hash usa bcrypt con costo 12
y los logs no contienen contraseña, token ni email completo.

### AC-AUTH-05 — Validación y rate limit

**Dado** un email inválido, una contraseña de 7 caracteres o un login repetido
fallido,
**Cuando** se envía la petición,
**Entonces** la API responde `422 VALIDATION_ERROR` o `429 RATE_LIMITED` según
corresponda, sin crear sesión.

## 2. Categorías y porcentajes

### AC-CAT-01 — Exactamente tres categorías

**Dado** un usuario registrado,
**Cuando** consulta sus categorías,
**Entonces** recibe exactamente 3, con posiciones `1`, `2` y `3`, y no existe
endpoint para crear una cuarta ni eliminar una.

### AC-CAT-02 — Nombres editables

**Dado** un usuario con categorías iniciales,
**Cuando** cambia los tres nombres por nombres únicos de 1 a 40 caracteres,
**Entonces** la API guarda los nuevos nombres y los devuelve en mayúsculas y
minúsculas tal como se enviaron (recortados).

### AC-CAT-03 — Suma exacta 100%

**Dado** el formulario de porcentajes,
**Cuando** el usuario envía 50%, 30% y 20%,
**Entonces** se guarda con suma `10000` bp y la respuesta es `200`.

### AC-CAT-04 — Porcentajes inválidos

**Dado** una configuración de porcentajes,
**Cuando** envía una suma de 99.99%, una suma de 100.01%, un valor negativo o un
valor mayor a 100%,
**Entonces** la API responde `422 PERCENTAGES_SUM_INVALID` o
`422 VALIDATION_ERROR` y no modifica nada.

### AC-CAT-05 — Cambio de porcentajes recalcula meses abiertos

**Dado** un ingreso de `$1,000.00` en el mes abierto con 50/30/20
(`500 / 300 / 200`),
**Cuando** el usuario guarda 40/40/20,
**Entonces** las asignaciones del ingreso pasan a `400 / 400 / 200`, la suma
sigue siendo `100000` centavos y la respuesta incluye el mes recalculado.

### AC-CAT-06 — Meses cerrados intactos

**Dado** un mes cerrado con ingresos repartidos al 50/30/20,
**Cuando** el usuario cambia los porcentajes a 40/40/20,
**Entonces** las asignaciones y saldos del mes cerrado no cambian y los nuevos
ingresos usan 40/40/20.

### AC-CAT-07 — Sin categorías ajenas ni cuarta categoría

**Dado** un usuario autenticado,
**Cuando** envía 2 o 4 categorías en `PUT /api/categories`, o usa el ID de una
categoría de otro usuario en un gasto,
**Entonces** la API responde `422 VALIDATION_ERROR` o `404 NOT_FOUND` y no
escribe datos.

## 3. Ingresos

### AC-INC-01 — Reparto automático

**Dado** porcentajes 50/30/20 y un ingreso de `$3,000.00` (`300000` centavos),
**Cuando** se registra el ingreso,
**Entonces** las asignaciones son `150000 / 90000 / 60000` centavos, suman
`300000` y se guardan con sus porcentajes.

### AC-INC-02 — Mayor residuo con centavos

**Dado** porcentajes 50/30/20 y un ingreso de `$100.01` (`10001` centavos),
**Cuando** se registra,
**Entonces** las asignaciones son `5001 / 3000 / 2000` centavos y suman `10001`.

### AC-INC-03 — Mayor residuo con porcentajes repetidos

**Dado** porcentajes 33.33/33.33/33.34 y un ingreso de `$100.01`,
**Cuando** se registra,
**Entonces** las asignaciones son `3333 / 3333 / 3335` centavos y suman `10001`.

### AC-INC-04 — Fechas inválidas

**Dado** un ingreso,
**Cuando** la fecha es futura en `America/Panama` o pertenece a un mes cerrado,
**Entonces** la API responde `422 FUTURE_DATE` o `409 MONTH_CLOSED` y no crea el
ingreso.

### AC-INC-05 — Edición de monto

**Dado** un ingreso de `$3,000.00` en un mes abierto,
**Cuando** se edita a `$2,000.00`,
**Entonces** sus asignaciones se recalculan a `1000 / 600 / 400` (50/30/20) y el
dashboard del mes refleja el nuevo asignado.

### AC-INC-06 — Eliminación

**Dado** un ingreso en un mes abierto,
**Cuando** se elimina,
**Entonces** la API responde `204`, se eliminan sus asignaciones y el asignado
del mes disminuye en el monto correspondiente.

### AC-INC-07 — Varios ingresos

**Dado** dos ingresos de `$1,000.00` y `$500.00` en el mismo mes con 50/30/20,
**Cuando** se consulta el dashboard,
**Entonces** el asignado total es `750 / 450 / 300` y cada ingreso conserva su
propio reparto exacto.

## 4. Gastos

### AC-GAS-01 — Gasto por categoría

**Dado** un usuario con categorías,
**Cuando** registra un gasto de `$1,600.00` en la categoría 1,
**Entonces** el gasto se guarda, descuenta solo de la categoría 1 y la respuesta
es `201`.

### AC-GAS-02 — Sobregiro permitido

**Dado** una categoría con `$1,500.00` asignados y sin arrastre,
**Cuando** se registra un gasto de `$1,600.00`,
**Entonces** el gasto se acepta, el disponible queda en `-$100.00` y no se
bloquea ni se descuenta de otra categoría.

### AC-GAS-03 — Aislamiento por categoría

**Dado** un gasto en la categoría 1,
**Cuando** se consulta el dashboard,
**Entonces** el gastado de las categorías 2 y 3 no cambia.

### AC-GAS-04 — Edición y cambio de categoría

**Dado** un gasto de `$100.00` en la categoría 1,
**Cuando** se mueve a la categoría 2,
**Entonces** el disponible de la categoría 1 aumenta `$100.00`, el de la
categoría 2 disminuye `$100.00` y no se altera la categoría 3.

### AC-GAS-05 — Mes cerrado

**Dado** un mes cerrado,
**Cuando** se intenta crear, editar o eliminar un gasto con fecha en ese mes,
**Entonces** la API responde `409 MONTH_CLOSED` y no modifica datos.

## 5. Dashboard

### AC-DASH-01 — Métricas del mes abierto

**Dado** un ingreso de `$3,000.00` (50/30/20) y gastos de `1600 / 800 / 500`,
**Cuando** se consulta el dashboard,
**Entonces** por categoría devuelve asignado `150000 / 90000 / 60000`, gastado
`160000 / 80000 / 50000`, disponible `-10000 / +10000 / +10000` y deuda
`10000 / 0 / 0`.

### AC-DASH-02 — Métricas del mes cerrado

**Dado** un mes cerrado,
**Cuando** se consulta su dashboard,
**Entonces** los valores provienen del cierre guardado, no de un recálculo en
vivo, y coinciden con `month_category_balances`.

### AC-DASH-03 — Deuda por categoría

**Dado** una categoría con disponible negativo,
**Cuando** se consulta el dashboard,
**Entonces** `debtCents = max(0, -availableCents)` para esa categoría y las
demás conservan su propia deuda o sobrante.

### AC-DASH-04 — Totales sin neteo

**Dado** disponibles `-100 / +100 / +100`,
**Cuando** se consultan los totales,
**Entonces** `totalDebt = 100`, `totalSurplus = 200` y `totalAvailable = 100`
(informativo); la deuda no se resta del sobrante de otra categoría.

### AC-DASH-05 — Estado provisional

**Dado** un mes cerrado con un mes anterior reabierto,
**Cuando** se consulta su dashboard,
**Entonces** devuelve `isProvisional: true` y los saldos recalculados con el
mes anterior abierto.

### AC-DASH-06 — Arrastre desde un mes abierto

**Dado** enero reabierto y abierto, y febrero sin movimientos ni cierre,
**Cuando** se consulta el dashboard de febrero,
**Entonces** el arrastre de cada categoría es el saldo en vivo de enero,
`isProvisional` es `true` y no se usa un cierre más antiguo.

## 6. Cierre de mes

### AC-CIE-01 — Cálculo del cierre

**Dado** enero con ingreso `$3,000.00`, gastos `1600 / 800 / 500` y sin arrastre,
**Cuando** se cierra enero,
**Entonces** se guarda `closing = -10000 / +10000 / +10000`, deuda
`10000 / 0 / 0` y el cierre es atómico para las tres categorías.

### AC-CIE-02 — Cierre anticipado con confirmación

**Dado** el mes en curso con movimientos,
**Cuando** se cierra sin `confirm: true`,
**Entonces** responde `422 CONFIRMATION_REQUIRED`. **Cuando** se cierra con
`confirm: true`, **Entonces** el mes queda cerrado y un nuevo ingreso con fecha
en ese mes responde `409 MONTH_CLOSED` hasta reabrirlo.

### AC-CIE-03 — Cierre idempotente

**Dado** un mes ya cerrado,
**Cuando** se vuelve a llamar al cierre,
**Entonces** responde `200` con el mismo cierre, no crea otro registro y no
cambia saldos ni deuda.

### AC-CIE-04 — Cierre automático

**Dado** enero con movimientos y abierto,
**Cuando** el usuario accede al dashboard de febrero,
**Entonces** enero se cierra automáticamente con sus saldos y febrero usa ese
arrastre.

### AC-CIE-05 — Mes vacío

**Dado** un mes sin movimientos,
**Cuando** no se cierra,
**Entonces** no se crea un cierre vacío y el siguiente cierre usa el último
cierre anterior. **Cuando** se cierra manualmente, **Entonces** se permite y
arrastra el saldo sin cambios.

### AC-CIE-06 — Cascada al cerrar

**Dado** enero reabierto con un gasto nuevo y febrero cerrado,
**Cuando** se vuelve a cerrar enero,
**Entonces** febrero se recalcula en cascada con el nuevo saldo de enero y queda
definitivo.

### AC-CIE-07 — Atomicidad

**Dado** un cierre con tres categorías,
**Cuando** falla la escritura de una de ellas,
**Entonces** no se guarda ninguna y el mes sigue abierto.

## 7. Arrastre y deuda

### AC-DEU-01 — Deuda al cerrar

**Dado** una categoría con disponible `-$100.00` al cerrar,
**Cuando** se consulta el cierre,
**Entonces** su deuda es `$100.00` y las otras categorías no la comparten.

### AC-DEU-02 — Descuento del mes siguiente

**Dado** febrero con ingreso `$3,000.00` (50/30/20) y arrastre
`-100 / +100 / +100`,
**Cuando** se consulta el disponible,
**Entonces** es `1400 / 1000 / 700`. Si gasta `1300 / 900 / 600`, el cierre de
febrero es `+100 / +100 / +100` y la deuda queda pagada.

### AC-DEU-03 — Deuda persistente

**Dado** el mismo febrero con deuda de `$100.00` en la categoría 1,
**Cuando** gasta `1500 / 900 / 600`,
**Entonces** el cierre es `-100 / +100 / +100` y la deuda de `$100.00` persiste.

### AC-DEU-04 — Arrastre de sobrante

**Dado** una categoría con `+$100.00` al cerrar,
**Cuando** se consulta el mes siguiente,
**Entonces** el arrastre es `+10000` centavos y suma al disponible de la misma
categoría.

### AC-DEU-05 — Sin neteo entre categorías

**Dado** una categoría con deuda y otra con sobrante,
**Cuando** se calcula el dashboard y el cierre,
**Entonces** cada saldo se conserva por separado y la deuda no reduce el
sobrante ajeno.

## 8. Reapertura y recálculo

### AC-REA-01 — Reapertura con confirmación

**Dado** un mes cerrado,
**Cuando** se reabre sin `confirm: true`,
**Entonces** responde `422 CONFIRMATION_REQUIRED`. **Cuando** se reabre con
`confirm: true`, **Entonces** el mes queda abierto, el cierre se marca
`reopened` y se registra un evento.

### AC-REA-02 — Mes abierto editable

**Dado** un mes reabierto,
**Cuando** se agrega, edita o elimina un ingreso o gasto con fecha en ese mes,
**Entonces** la operación se acepta y el disponible se recalcula.

### AC-REA-03 — Cascada de reapertura

**Dado** enero cerrado con `-100 / +100 / +100` y febrero cerrado con
`+50 / ...`,
**Cuando** se reabre enero, se agrega un gasto de `$20.00` en la categoría 1 y
se cierra enero,
**Entonces** enero cierra en `-120` y febrero se recalcula a `+30` en la
categoría 1.

### AC-REA-04 — Cierres posteriores provisionales

**Dado** enero reabierto y febrero cerrado,
**Cuando** se modifica enero sin cerrarlo,
**Entonces** febrero se recalcula y queda `isProvisional: true` hasta que enero
se cierre de nuevo.

### AC-REA-05 — Inmutabilidad sin reapertura

**Dado** un mes cerrado no reabierto,
**Cuando** se intenta modificar un ingreso o gasto,
**Entonces** la API responde `409 MONTH_CLOSED` y no cambia el cierre.

### AC-REA-06 — Reapertura no recalcula asignaciones por sí sola

**Dado** un mes cerrado con asignaciones guardadas y porcentajes actuales
distintos,
**Cuando** se reabre sin guardar porcentajes,
**Entonces** las asignaciones del mes se conservan y el usuario debe guardar
porcentajes para recalcularlas.

### AC-REA-07 — No cerrar un mes posterior con un reabierto pendiente

**Dado** enero reabierto y aún abierto, y febrero cerrado,
**Cuando** se intenta cerrar marzo con `confirm: true`,
**Entonces** la API responde `409 MONTH_STATE_CONFLICT`; después de cerrar enero
y recalcular febrero, el cierre de marzo se acepta.

## 9. Meses, fechas y zona horaria

### AC-MES-01 — Frontera de zona horaria

**Dado** que en UTC es `2026-02-01T00:30:00Z`,
**Cuando** el servidor calcula “hoy” en `America/Panama`,
**Entonces** es `2026-01-31` y una fecha `2026-02-01` se rechaza como futura.

### AC-MES-02 — Fecha futura

**Dado** un ingreso o gasto con fecha posterior a hoy en `America/Panama`,
**Cuando** se registra,
**Entonces** responde `422 FUTURE_DATE`.

### AC-MES-03 — Formatos

**Dado** un mes `2026-2`, una fecha `2026-02-30` o un timestamp inválido,
**Cuando** se envía,
**Entonces** responde `400 BAD_REQUEST` o `422 VALIDATION_ERROR`.

### AC-MES-04 — El mes actual no se cierra solo

**Dado** el último día del mes en curso,
**Cuando** el usuario consulta su dashboard sin pedir cierre,
**Entonces** el mes sigue abierto y solo se cierra al acceder a un mes posterior
o al ejecutar el cierre manual.

## 10. Validaciones e integridad

### AC-VAL-01 — Montos

**Dado** un monto cero, negativo, decimal o mayor a `9_999_999_999` centavos,
**Cuando** se envía,
**Entonces** responde `422 VALIDATION_ERROR` y no escribe.

### AC-VAL-02 — Textos

**Dado** un nombre vacío, un nombre de 41 caracteres, una descripción de 161 o
un nombre duplicado sin distinguir mayúsculas,
**Cuando** se guarda,
**Entonces** responde `422 VALIDATION_ERROR` o `409` según corresponda.

### AC-VAL-03 — Identificadores

**Dado** un UUID mal formado,
**Cuando** se usa en una ruta,
**Entonces** responde `400 BAD_REQUEST`.

### AC-VAL-04 — Invariantes

**Dado** una base con datos de prueba,
**Cuando** se ejecutan las consultas de integridad,
**Entonces** no hay usuarios con suma de porcentajes distinta de `10000`, ni
ingresos cuyas asignaciones no sumen su monto, ni cierres con la fórmula rota.

## 11. Interfaz

### AC-UI-01 — Configuración visible

**Dado** el onboarding,
**Cuando** el usuario edita sus 3 categorías,
**Entonces** ve el porcentaje de cada una y un indicador de suma que impide
guardar si no es exactamente 100%.

### AC-UI-02 — Dashboard legible

**Dado** un mes con datos,
**Cuando** se abre el dashboard,
**Entonces** se muestran por categoría asignado, gastado, disponible y deuda, y
los montos se formatean en USD con locale `es-PA`.

### AC-UI-03 — Sobregiro y deuda visibles

**Dado** una categoría con disponible negativo,
**Cuando** se muestra el dashboard,
**Entonces** el disponible se ve como negativo, la deuda se etiqueta como deuda
de esa categoría y se advierte que se descontará el mes siguiente.

### AC-UI-04 — Confirmaciones

**Dado** un cierre anticipado o una reapertura,
**Cuando** el usuario ejecuta la acción,
**Entonces** la UI pide confirmación explícita y muestra el efecto esperado
antes de enviar.

## 12. Proceso y calidad

### AC-PRO-01 — Puertas de calidad

**Dado** un PR listo para revisión,
**Cuando** se ejecutan `npm run lint`, `npm run typecheck` y `npm run test`,
**Entonces** todos terminan sin errores.

### AC-PRO-02 — Registro de tareas

**Dado** una tarea terminada,
**Cuando** se revisa `specs/ai-log.md`,
**Entonces** existe una entrada `AI-###` con fecha, issue, agente, rama,
commits, archivos, decisiones, pruebas y estado.

### AC-PRO-03 — Flujo Git

**Dado** un cambio en el repositorio,
**Cuando** se revisa el historial,
**Entonces** existe un issue, una rama con nombre permitido, commits de agente
con autor propio, un PR revisado y un squash merge; no hay commits directos a
`main`.

## 13. Matriz de trazabilidad

| Criterio | Reglas | Verificación |
| --- | --- | --- |
| AC-AUTH-01..05 | BR-AUT-01..05 | API + integración |
| AC-CAT-01..07 | BR-CAT-01..07 | Dominio + API |
| AC-INC-01..07 | BR-INC-01..07 | Dominio + API |
| AC-GAS-01..05 | BR-GAS-01..05 | API |
| AC-DASH-01..06 | BR-DIS-01..03 | API |
| AC-CIE-01..07 | BR-CIE-01..07 | Dominio + integración |
| AC-DEU-01..05 | BR-DEU-01..05 | Dominio + integración |
| AC-REA-01..07 | BR-REA-01..06, BR-CIE-03 | Integración |
| AC-MES-01..04 | BR-MES-01..04 | Dominio + integración |
| AC-VAL-01..04 | BR-VAL-01..04 | Dominio + integración |
| AC-UI-01..04 | BR-CAT-04, BR-GAS-03, BR-REA-01 | Manual / componentes |
| AC-PRO-01..03 | AGENTS.md | CI + revisión |

## 14. Definición de terminado

Un criterio está terminado cuando:

1. Existe una prueba automatizada o evidencia manual adjunta al PR.
2. La prueba falla antes del cambio y pasa después, cuando aplique.
3. El comportamiento coincide con los números del criterio.
4. No quedan ambigüedades ni preguntas abiertas sin issue.
5. La entrada de `specs/ai-log.md` referencia el criterio y el estado.
