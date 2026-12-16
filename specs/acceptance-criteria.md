# Criterios de aceptación

| Campo | Valor |
| --- | --- |
| Versión | 1.1 |
| Fecha | 2026-12-15 |
| Estado | Aprobado: MVP y Versión 2 |
| Formato | Dado / Cuando / Entonces |
| Convención | Montos en centavos; porcentajes en puntos base |

## 0. Uso

- Cada criterio tiene un ID `AC-*` y referencia sus reglas `BR-*`.
- Un issue solo se cierra cuando todos sus `AC-*` están verificados.
- Los criterios de dominio y API MUST tener prueba automatizada. Los de UI y
  proceso pueden verificarse manualmente y quedar registrados en el PR.
- Los ejemplos usan USD y la zona `America/Panama`.
- Los criterios `AC-V2-*` y `AC-REA-*` son Versión 2 y no bloquean el MVP.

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
**Cuando** el usuario A intenta leer, editar o eliminar un ingreso, gasto o
categoría propia del usuario B por su ID,
**Entonces** la API responde `404 NOT_FOUND` y no revela la existencia del
recurso.

`GET /api/months/:month` representa una vista neutral del período del usuario
autenticado y no consulta ni revela movimientos o cierres ajenos. Si el usuario
no tiene cierre propio en ese mes, responde `200 open` con `closure: null`, aun
si otro usuario tenga actividad en el mismo `YYYY-MM`.

### AC-AUTH-04 — Contraseñas seguras

**Dado** un registro o login,
**Cuando** se inspecciona la base y los logs,
**Entonces** la contraseña no aparece en claro, el hash usa bcrypt con costo 12
y los logs no contienen contraseña, token ni email completo.

### AC-AUTH-05 — Validación de credenciales

**Dado** un email inválido, una contraseña de 7 caracteres o una contraseña que
excede 72 bytes UTF-8,
**Cuando** se envía la petición,
**Entonces** la API responde `422 VALIDATION_ERROR`, sin crear sesión. No hay
rate limit en el MVP; `AC-V2-SEC-01` lo cubre en Versión 2.

## 2. Categorías y porcentajes

### AC-CAT-01 — Exactamente tres categorías

**Dado** un usuario registrado,
**Cuando** consulta sus categorías,
**Entonces** recibe exactamente 3, con posiciones `1`, `2` y `3`, y no existe
endpoint para crear una cuarta ni eliminar una.

### AC-CAT-02 — Nombres editables

**Dado** un usuario con categorías iniciales,
**Cuando** cambia los tres nombres por nombres únicos de 1 a 40 caracteres,
**Entonces** la API guarda los nuevos nombres y los devuelve recortados, tal
como se enviaron.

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

### AC-CAT-05 — Cambio de porcentajes solo afecta ingresos nuevos

**Dado** un ingreso de `$1,000.00` en un mes abierto con 50/30/20
(`500 / 300 / 200`),
**Cuando** el usuario guarda 40/40/20,
**Entonces** el ingreso existente sigue en `500 / 300 / 200`, la respuesta solo
devuelve las categorías actualizadas y un ingreso nuevo de `$1,000.00` se
reparte `400 / 400 / 200`.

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

### AC-INC-05 — Edición de monto con porcentajes guardados

**Dado** un ingreso de `$3,000.00` repartido 50/30/20 y los porcentajes actuales
del usuario cambiaron a 40/40/20,
**Cuando** se edita el monto a `$2,000.00` en un mes abierto,
**Entonces** sus asignaciones se recalculan con 50/30/20 a `1000 / 600 / 400` y
el dashboard refleja el nuevo asignado.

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

### AC-DASH-05 — Arrastre desde el último cierre

**Dado** enero cerrado con saldos `-100 / +100 / +100` y febrero abierto con
movimientos,
**Cuando** se consulta el dashboard de febrero,
**Entonces** el arrastre es `-10000 / +10000 / +10000`, tomado del cierre de
enero y no de un saldo en vivo.

### AC-DASH-06 — Mes anterior pendiente

**Dado** enero con movimientos y sin cierre, y febrero con movimientos,
**Cuando** se consulta el dashboard de febrero,
**Entonces** la API responde `409 MONTH_STATE_CONFLICT` y no muestra un arrastre
incompleto. Un mes anterior sin movimientos no bloquea.

## 6. Cierre de mes

### AC-CIE-01 — Cálculo del cierre

**Dado** enero con ingreso `$3,000.00`, gastos `1600 / 800 / 500` y sin arrastre,
**Cuando** se cierra enero,
**Entonces** se guarda `closing = -10000 / +10000 / +10000`, deuda
`10000 / 0 / 0` y el cierre es atómico para las tres categorías.

### AC-CIE-02 — Cierre siempre con confirmación

**Dado** el mes en curso con movimientos,
**Cuando** se cierra sin `confirm: true`,
**Entonces** responde `422 CONFIRMATION_REQUIRED`. **Cuando** se cierra con
`confirm: true`, **Entonces** el mes queda cerrado y un nuevo ingreso con fecha
en ese mes responde `409 MONTH_CLOSED` hasta una reapertura de Versión 2.

### AC-CIE-03 — Cierre idempotente

**Dado** un mes ya cerrado,
**Cuando** se vuelve a llamar al cierre con `confirm: true`,
**Entonces** responde `200` con el mismo cierre, no crea otro registro y no
cambia saldos ni deuda.

### AC-CIE-04 — Orden cronológico

**Dado** enero con movimientos y abierto, y febrero con movimientos,
**Cuando** se intenta cerrar febrero,
**Entonces** la API responde `409 MONTH_STATE_CONFLICT`. Después de cerrar enero,
el cierre de febrero se acepta y usa el arrastre de enero.

### AC-CIE-05 — Mes vacío

**Dado** un mes sin movimientos,
**Cuando** no se cierra,
**Entonces** no se crea un cierre vacío y el siguiente cierre usa el último
cierre anterior. **Cuando** se cierra manualmente con `confirm: true`,
**Entonces** se permite y arrastra el saldo sin cambios.

### AC-CIE-06 — Atomicidad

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

## 8. Meses, fechas y zona horaria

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
**Cuando** el usuario consulta su dashboard o accede a otro mes sin pedir cierre,
**Entonces** el mes sigue abierto y solo se cierra con la acción manual de
cierre. El cierre automático es Versión 2 (`AC-V2-CIE-01`).

## 9. IA de solo lectura

### AC-IA-01 — MCP solo lectura

**Dado** el servidor MCP configurado,
**Cuando** se enumeran sus herramientas,
**Entonces** solo aparece `get_month_summary` y no existe ninguna herramienta de
escritura, SQL libre ni acceso a archivos.

### AC-IA-02 — Aislamiento por usuario

**Dado** `FINANZAS_USER_ID` con el UUID del usuario A,
**Cuando** se solicita el resumen de un mes,
**Entonces** solo se devuelven datos del usuario A. Sin la variable o con un
UUID inválido, el servidor falla cerrado y no devuelve datos.

### AC-IA-03 — Resumen consistente con el dashboard

**Dado** el mismo usuario y mes,
**Cuando** se compara `get_month_summary` con `GET /api/dashboard`,
**Entonces** `assigned`, `spent`, `available`, `debt`, `surplus`, `carryIn` y
totales coinciden, en centavos enteros. Un mes futuro o con meses anteriores
pendientes devuelve el mismo error que el dashboard.

### AC-IA-04 — Privacidad

**Dado** una ejecución del MCP,
**Cuando** se revisan logs y errores,
**Entonces** no aparecen email, tokens, ruta de la base, secretos ni montos por
usuario, y el proceso no envía datos financieros a servicios externos.

### AC-IA-05 — La skill no inventa ni escribe

**Dado** una pregunta del usuario sobre su mes,
**Cuando** la skill responde,
**Entonces** llama a `get_month_summary` antes de afirmar cifras, explica
excesos/deudas/sobrantes con esos datos, aclara que no es asesoría financiera y,
si se pide un cambio, deriva a la interfaz sin intentar escribir.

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
ingresos cuyas asignaciones no sumen su monto, ni cierres con la fórmula rota, ni
más de un cierre por usuario-mes.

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

### AC-UI-04 — Confirmación de cierre

**Dado** un cierre anticipado,
**Cuando** el usuario ejecuta la acción,
**Entonces** la UI pide confirmación explícita y muestra el efecto esperado antes
de enviar. No hay acciones de reapertura en el MVP.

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
**Entonces** existe un issue, una rama con nombre permitido creada desde
`develop`, commits de agente con autor propio, un PR revisado y un merge commit
hacia `develop`; `main` solo recibe merges aprobados por el usuario y no hay
commits directos.

### AC-PRO-04 — CI en cada PR

**Dado** un PR abierto,
**Cuando** se ejecuta GitHub Actions,
**Entonces** corre lint, typecheck y pruebas, y el PR no se fusiona si falla. Si
todavía no existe `package.json`, el workflow lo informa y no simula un verde.

## 13. Versión 2

No se implementa sin issue, migración y pruebas propias.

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
**Entonces** las asignaciones del mes se conservan.

### AC-REA-07 — No cerrar un mes posterior con un reabierto pendiente

**Dado** enero reabierto y aún abierto, y febrero cerrado,
**Cuando** se intenta cerrar marzo con `confirm: true`,
**Entonces** la API responde `409 MONTH_STATE_CONFLICT`; después de cerrar enero
y recalcular febrero, el cierre de marzo se acepta.

### AC-V2-CIE-01 — Cierre automático al acceder a un mes nuevo

**Dado** enero con movimientos y abierto,
**Cuando** el usuario accede al dashboard de febrero,
**Entonces** enero se cierra automáticamente con sus saldos y febrero usa ese
arrastre. El cierre automático no crea cierres de meses vacíos.

### AC-V2-CIE-02 — El cierre automático se detiene ante una reapertura

**Dado** enero reabierto manualmente y aún abierto, y febrero con movimientos,
**Cuando** el usuario accede a marzo,
**Entonces** el cierre automático no cierra enero ni febrero y la respuesta
indica que hay un mes pendiente.

### AC-V2-DASH-01 — Arrastre provisional desde un mes abierto

**Dado** enero reabierto y abierto, y febrero sin movimientos ni cierre,
**Cuando** se consulta el dashboard de febrero,
**Entonces** el arrastre de cada categoría es el saldo en vivo de enero,
`isProvisional` es `true` y no se usa un cierre más antiguo.

### AC-V2-DASH-02 — Dashboard de cierre provisional

**Dado** un mes cerrado con un mes anterior reabierto,
**Cuando** se consulta su dashboard,
**Entonces** devuelve `isProvisional: true` y los saldos recalculados con el
mes anterior abierto.

### AC-V2-SEC-01 — Rate limit de login

**Dado** intentos de login repetidos fallidos,
**Cuando** se supera el límite configurado,
**Entonces** la API responde `429 RATE_LIMITED` sin crear sesión.

### AC-V2-EVT-01 — Auditoría de meses

**Dado** un cierre, una reapertura o un recálculo,
**Cuando** se consulta `month_events`,
**Entonces** existe un evento append-only con tipo, mes, usuario y timestamp,
sin secretos ni datos personales.

## 14. Matriz de trazabilidad

### MVP

| Criterio | Reglas | Verificación |
| --- | --- | --- |
| AC-AUTH-01..05 | BR-AUT-01..05 | API + integración |
| AC-CAT-01..07 | BR-CAT-01..07 | Dominio + API |
| AC-INC-01..07 | BR-INC-01..07 | Dominio + API |
| AC-GAS-01..05 | BR-GAS-01..05 | API |
| AC-DASH-01..06 | BR-DIS-01..04 | API |
| AC-CIE-01..06 | BR-CIE-01..05 | Dominio + integración |
| AC-DEU-01..05 | BR-DEU-01..05 | Dominio + integración |
| AC-MES-01..04 | BR-MES-01..04 | Dominio + integración |
| AC-IA-01..05 | BR-IA-01..06 | MCP + integración |
| AC-VAL-01..04 | BR-VAL-01..04 | Dominio + integración |
| AC-UI-01..04 | BR-CAT-04, BR-GAS-03, BR-CIE-01 | Manual / componentes |
| AC-PRO-01..04 | AGENTS.md | CI + revisión |

### Versión 2

| Criterio | Reglas | Verificación |
| --- | --- | --- |
| AC-REA-01..07 | BR-REA-01..06 | Integración |
| AC-V2-CIE-01..02 | BR-CIE-06..07 | Integración |
| AC-V2-DASH-01..02 | BR-DIS-05 | Integración |
| AC-V2-SEC-01 | BR-SEC-01 | Integración |
| AC-V2-EVT-01 | BR-EVT-01 | Integración |

## 15. Definición de terminado

Un criterio está terminado cuando:

1. Existe una prueba automatizada o evidencia manual adjunta al PR.
2. La prueba falla antes del cambio y pasa después, cuando aplique.
3. El comportamiento coincide con los números del criterio.
4. No quedan ambigüedades ni preguntas abiertas sin issue.
5. La entrada de `specs/ai-log.md` referencia el criterio y el estado.
