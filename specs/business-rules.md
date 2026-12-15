# Reglas de negocio

| Campo | Valor |
| --- | --- |
| Versión | 1.1 |
| Fecha | 2026-12-15 |
| Estado | Aprobado: MVP y Versión 2 |
| Autor | Bootstrap (orquestador) |
| Moneda | USD (`es-PA`) |
| Zona horaria | `America/Panama` |

## 0. Convenciones

- **MUST/SHOULD** en mayúsculas indican obligación o recomendación.
- Todos los montos se guardan y calculan en **centavos enteros**
  (`amountCents`). No se usan flotantes para dinero.
- Todos los porcentajes se guardan en **puntos base enteros**
  (`percentageBp`): `10000` = `100.00%`; `1` = `0.01%`.
- Los meses usan `YYYY-MM`; las fechas de negocio, `YYYY-MM-DD`; los timestamps,
  ISO 8601 UTC.
- `u` = usuario, `m` = mes (`YYYY-MM`), `c` = categoría.
- Un mes es **abierto** si no tiene cierre. Es **cerrado** si lo tiene. En el MVP
  un mes cerrado es **inmutable**: no se reabre ni se modifica.
- La reapertura, la cascada, los cierres provisionales, el cierre automático y
  la tabla `month_events` son **Versión 2**. No forman parte del MVP.
- El **MVP** es lo que se implementa primero; la **Versión 2** es backlog
  aprobado en specs, pero requiere issue, migración y pruebas propias.

## 1. Categorías y porcentajes

### BR-CAT-01 — Exactamente tres categorías

Cada usuario MUST tener exactamente tres categorías. No se pueden agregar ni
eliminar. El registro crea las tres en una sola transacción.

### BR-CAT-02 — Nombres editables

Cada categoría tiene un nombre de 1 a 40 caracteres, sin espacios al inicio ni
al final, único por usuario sin distinguir mayúsculas. El nombre MUST ser
editable. La posición (`1..3`) es fija y se usa para mostrar y desempatar.

### BR-CAT-03 — Porcentajes válidos

Cada porcentaje MUST cumplir `0 <= percentageBp <= 10000`. Se admiten hasta dos
decimales (puntos base enteros).

### BR-CAT-04 — Suma exacta

La suma de los tres porcentajes de un usuario MUST ser exactamente `10000`
puntos base. No se acepta `99.99%` ni `100.01%`. Los valores negativos se
rechazan.

### BR-CAT-05 — Valores iniciales

Al registrarse, el usuario recibe tres categorías editables:
`Necesidades` 50%, `Gustos` 30%, `Ahorro` 20%. El usuario SHOULD revisarlas
antes de registrar ingresos, pero puede usarlas de inmediato.

### BR-CAT-06 — Cambio de porcentajes

Al guardar una configuración válida:

1. Se actualizan los porcentajes actuales del usuario.
2. Los ingresos existentes **no se recalculan**: conservan sus asignaciones y
   los porcentajes guardados con cada ingreso.
3. Los ingresos nuevos usan los porcentajes vigentes al registrarse.
4. Los meses cerrados no cambian.
5. La operación MUST ser atómica y MUST validar la suma antes de escribir.

Cambiar porcentajes nunca reescribe el pasado. Para aplicar porcentajes nuevos a
un ingreso existente, el usuario debe eliminarlo y volver a registrarlo mientras
el mes esté abierto.

### BR-CAT-07 — Sin categorías ajenas

Un gasto o una asignación MUST referenciar una categoría del mismo usuario. Una
categoría ajena se trata como inexistente (`404`).

## 2. Ingresos y reparto

### BR-INC-01 — Monto válido

El monto MUST ser un entero positivo en centavos:
`1 <= amountCents <= 9_999_999_999`. Se rechazan cero, negativos, decimales y
valores fuera de rango.

### BR-INC-02 — Fecha

La fecha de negocio MUST ser una fecha válida `YYYY-MM-DD`, no futura según
`America/Panama`. El mes se deriva de esa fecha. El mes MUST estar abierto.

### BR-INC-03 — Reparto automático

Al registrar un ingreso se reparte el 100% de su monto entre las tres categorías
con los porcentajes vigentes del usuario, usando el método de **mayor residuo**
(BR-INC-04). La suma de las tres asignaciones MUST ser exactamente el monto del
ingreso.

### BR-INC-04 — Método de mayor residuo

Para un ingreso de `A` centavos y porcentajes `p1, p2, p3` en puntos base:

1. Calcular `raw_i = A * p_i / 10000`.
2. Asignar `base_i = floor(raw_i)`.
3. Calcular `residuo = A - (base_1 + base_2 + base_3)`.
4. Asignar un centavo a cada categoría ordenada por `raw_i - base_i` de mayor a
   menor, hasta consumir `residuo`.
5. Si hay empate en el residuo, desempatar por posición ascendente de la
   categoría (`1`, `2`, `3`).

`residuo` siempre está entre `0` y `2` con tres categorías. El resultado es
determinista y suma exacta. La implementación MUST usar aritmética entera: el
residuo fraccionario se compara con `(A * p_i) mod 10000`, sin `float`.

### BR-INC-05 — Asignaciones almacenadas

Cada ingreso MUST guardar sus tres asignaciones con el porcentaje usado
(`percentageBp`) y el monto asignado. Los meses cerrados conservan esas
asignaciones aunque los porcentajes actuales cambien.

### BR-INC-06 — Edición y eliminación

Mientras el mes está abierto:

- Editar el monto MUST recalcular las asignaciones usando los porcentajes
  guardados en ese ingreso, no los porcentajes actuales del usuario.
- Cambiar la fecha a otro mes abierto MUST reasignar el ingreso; las
  asignaciones se conservan.
- Cambiar la fecha a un mes cerrado MUST rechazarse con `409 MONTH_CLOSED`.
- Eliminar un ingreso MUST eliminar sus asignaciones y actualizar el disponible.
- No hay recálculo de meses posteriores en el MVP.

### BR-INC-07 — Varios ingresos

Se permiten múltiples ingresos en el mismo mes. Cada uno se reparte por
separado; la asignación total del mes es la suma de las asignaciones de sus
ingresos.

## 3. Gastos

### BR-GAS-01 — Monto válido

El monto MUST ser un entero positivo en centavos, con el mismo rango que
BR-INC-01.

### BR-GAS-02 — Categoría y fecha

El gasto MUST pertenecer a una de las tres categorías del usuario y tener una
fecha válida no futura en `America/Panama`. El mes MUST estar abierto.

### BR-GAS-03 — Sobregiro permitido

Un gasto puede superar el disponible de su categoría. El sistema MUST registrar
el gasto y MUST NOT bloquearlo. El exceso se refleja como disponible negativo y,
al cerrar el mes, como deuda de esa categoría (BR-DEU-01).

### BR-GAS-04 — Sin reparto

El gasto descuenta únicamente de su categoría. No se reparte entre categorías ni
consume el disponible de las demás.

### BR-GAS-05 — Edición y eliminación

Mientras el mes está abierto se puede editar el monto, la categoría, la fecha o
la descripción, y se puede eliminar el gasto. Mover un gasto a otra categoría
del mismo usuario MUST recalcular ambos disponibles. No hay recálculo de meses
posteriores en el MVP.

## 4. Disponible

### BR-DIS-01 — Fórmula

Para un usuario `u`, mes `m` y categoría `c`:

```
asignado(u,m,c)  = suma de asignaciones de ingresos de m en c
gastado(u,m,c)   = suma de gastos de m en c
arrastre(u,m,c)  = saldo del último cierre anterior a m
disponible(u,m,c)= arrastre(u,m,c) + asignado(u,m,c) - gastado(u,m,c)
```

- El **último cierre anterior** es el cierre con el `year_month` más reciente
  menor que `m`, aunque entre ambos haya meses sin movimientos.
- Si no existe cierre anterior, `arrastre = 0` para las tres categorías.
- `arrastre` es un valor **firmado**: positivo es sobrante; negativo es deuda.
- No se usa el saldo en vivo de un mes abierto como arrastre en el MVP. Eso es
  Versión 2 (BR-DIS-05).
- Un mes anterior con movimientos y sin cierre bloquea el dashboard y el cierre
  de `m` (BR-DIS-04).

### BR-DIS-02 — Disponible de un mes cerrado

Para un mes cerrado, `disponible` MUST ser el `closing_balance_cents` guardado en
el cierre, no un cálculo en vivo.

### BR-DIS-03 — Totales

El dashboard puede mostrar totales informativos:

```
total_asignado  = Σ asignado(u,m,c)
total_gastado   = Σ gastado(u,m,c)
total_arrastre  = Σ arrastre(u,m,c)
total_disponible= Σ disponible(u,m,c)
total_deuda     = Σ max(0, -disponible(u,m,c))
total_sobrante  = Σ max(0,  disponible(u,m,c))
```

`total_disponible` es la suma algebraica y puede ser negativa. `total_deuda` y
`total_sobrante` NO se netean entre categorías.

### BR-DIS-04 — Meses anteriores pendientes

Antes de mostrar el dashboard de `m` o de cerrar `m`, todos los meses anteriores
con al menos un ingreso o gasto MUST estar cerrados. Si alguno está abierto, la
API responde `409 MONTH_STATE_CONFLICT` y no muestra un arrastre incompleto.

Los meses anteriores sin movimientos no requieren cierre y no bloquean.

## 5. Cierre de mes

### BR-CIE-01 — Mes cerrable

Se puede cerrar un mes si está abierto y no es futuro. El cierre es **manual** y
exige `confirm: true` en todos los casos. Un mes con movimientos o sin ellos
puede cerrarse manualmente.

### BR-CIE-02 — Cálculo

En una única transacción `BEGIN IMMEDIATE`, para cada categoría:

```
carry_in   = arrastre(u,m,c)
assigned   = asignado(u,m,c)
spent      = gastado(u,m,c)
closing    = carry_in + assigned - spent
debt       = max(0, -closing)
surplus    = max(0,  closing)
```

Se guarda `carry_in`, `assigned`, `spent`, `closing` y el porcentaje vigente de
la categoría al cierre, solo como referencia informativa. Ese porcentaje no se
usa para recalcular el cierre; las asignaciones reales viven en cada ingreso. El
cierre MUST ser atómico: o se guardan las tres categorías, o ninguna.

### BR-CIE-03 — Orden cronológico

Antes de cerrar `m`, todos los meses anteriores con movimientos MUST estar
cerrados. Si alguno está abierto, el cierre MUST rechazarse con
`409 MONTH_STATE_CONFLICT`; no existe cierre automático en el MVP. Primero se
cierra el mes pendiente más antiguo.

### BR-CIE-04 — Idempotencia

Cerrar un mes ya cerrado MUST devolver el cierre existente sin crear otro ni
alterar saldos. Un usuario-mes tiene como máximo un cierre.

### BR-CIE-05 — Mes cerrado inmutable

Después del cierre, el mes es inmutable: no se pueden crear, editar ni eliminar
ingresos o gastos con fecha en ese mes; la API responde `409 MONTH_CLOSED`. No se
puede borrar ni modificar el cierre. En el MVP no hay reapertura.

El usuario puede cerrar el mes en curso antes de que termine, con confirmación
explícita. Después del cierre, el resto del mes calendario queda sin movimientos
nuevos.

## 6. Arrastre y deuda

### BR-DEU-01 — Deuda por categoría

Al cerrar, si `closing < 0`, la categoría tiene una deuda de `-closing`. La deuda
pertenece solo a esa categoría. No se transfiere ni se compensa con las demás.

### BR-DEU-02 — Pago automático

El saldo firmado se arrastra al mes siguiente. Si hay deuda, reduce el disponible
de esa misma categoría antes de nuevos gastos:

```
disponible_mes_siguiente = asignado + arrastre_negativo - gastado
```

No hay pago manual, intereses, mora ni fecha de vencimiento en el MVP.

### BR-DEU-03 — Deuda persistente

La deuda se arrastra mes a mes hasta que el disponible de la categoría vuelva a
ser positivo o cero al cerrar. Si el usuario gasta todo el asignado, la deuda no
se reduce.

### BR-DEU-04 — Meses sin cierre

Si un mes no tiene movimientos ni cierre, no es obligatorio cerrarlo. El
siguiente mes usa el saldo del último cierre anterior. No se usan saldos en vivo
de meses abiertos como arrastre en el MVP. Esto evita cierres vacíos y conserva
la deuda y el sobrante.

### BR-DEU-05 — Sin neteo

Una deuda en una categoría NUNCA se resta del sobrante de otra. Los totales del
dashboard son informativos y no alteran los saldos por categoría.

## 7. Meses, fechas y zona horaria

### BR-MES-01 — Zona horaria

La pertenencia de una fecha a un mes se decide en `America/Panama` (UTC-5, sin
horario de verano). El servidor MUST usar esa zona, no la del navegador.

### BR-MES-02 — Fechas no futuras

No se aceptan ingresos ni gastos con fecha posterior a hoy en `America/Panama`.
La fecha de hoy la determina el servidor.

### BR-MES-03 — Formato

Meses `YYYY-MM`, fechas `YYYY-MM-DD`, timestamps ISO 8601 UTC. No se aceptan
formatos ambiguos ni fechas inexistentes (por ejemplo, `2026-02-30`).

### BR-MES-04 — Sin cierre automático

El mes en curso no se cierra automáticamente por el paso del tiempo ni por
acceder a otro mes. Solo se cierra con la acción manual de cierre del usuario.
El cierre automático es Versión 2 (BR-CIE-06).

## 8. Autenticación y aislamiento

### BR-AUT-01 — Registro

El registro requiere email válido y único (sin distinguir mayúsculas) y
contraseña de 8 a 72 caracteres. La implementación MUST rechazar contraseñas
cuya codificación UTF-8 exceda 72 bytes. La contraseña MUST almacenarse con hash
(bcrypt, costo 12) y nunca en logs.

### BR-AUT-02 — Sesión

El login exitoso emite un JWT firmado (HS256) con vigencia de 7 días, guardado en
cookie `HttpOnly`, `SameSite=Lax`, `Path=/` y `Secure` en producción. El cliente
no lee el token.

### BR-AUT-03 — Aislamiento

Toda consulta y mutación MUST filtrar por `user_id`. Un recurso de otro usuario
responde `404 NOT_FOUND`, incluso si el identificador existe.

### BR-AUT-04 — Sin acceso anónimo

Salvo registro, login y logout, todos los endpoints requieren sesión válida. Sin
sesión responden `401 UNAUTHENTICATED`.

### BR-AUT-05 — Logout

El logout MUST invalidar la cookie en el cliente. El MVP no mantiene una lista
de revocación de JWT; la cookie expira en 7 días.

## 9. IA generativa de solo lectura

### BR-IA-01 — Servidor MCP de solo lectura

El servidor MCP MUST exponer únicamente la herramienta `get_month_summary`. MUST
NOT exponer herramientas de escritura, SQL libre, acceso al sistema de archivos
ni cambios de configuración. La conexión a SQLite MUST abrirse en modo
`readonly`.

### BR-IA-02 — Aislamiento por usuario

El servidor MCP MUST obtener el usuario de una variable de entorno
(`FINANZAS_USER_ID`) y MUST NOT aceptar `user_id` como entrada de la herramienta.
Toda consulta filtra por ese usuario. Si la variable falta o es inválida, el
servidor falla cerrado y no devuelve datos.

### BR-IA-03 — Resumen consistente

Para el mismo usuario y mes, `get_month_summary` MUST devolver los mismos
`assigned`, `spent`, `available`, `debt`, `surplus`, `carryIn` y totales que
`GET /api/dashboard`. Los montos van en centavos enteros y los porcentajes en
puntos base. Un mes futuro o con meses anteriores pendientes responde con el
mismo error que el dashboard.

### BR-IA-04 — Privacidad y alcance local

El servidor MCP MUST ser local (transporte `stdio` en el MVP). MUST NOT enviar
datos financieros a servicios externos por sí mismo. Los logs y errores MUST NOT
incluir secretos, email, tokens, ruta de la base ni montos por usuario. No se
entrena ningún modelo con los datos.

### BR-IA-05 — Skill de análisis

La skill MUST llamar a `get_month_summary` antes de afirmar cualquier cifra. MUST
explicar excesos (`available < 0` o `debt > 0`), deudas y sobrantes; MUST
recomendar acciones basadas solo en el resumen; MUST aclarar que es una
recomendación no vinculante y no asesoría financiera. MUST NOT inventar datos ni
pedir al usuario que pegue información financiera sensible.

### BR-IA-06 — Sin escrituras desde la IA

La IA MUST NOT crear, editar ni eliminar ingresos, gastos, categorías, cierres o
porcentajes. Si el usuario pide un cambio, la skill lo deriva a la interfaz de la
aplicación y recuerda que el MCP es de solo lectura.

## 10. Validaciones e invariantes

### BR-VAL-01 — Montos

Enteros positivos en centavos. Cero, negativos, decimales y texto se rechazan.

### BR-VAL-02 — Descripciones

Opcionales, máximo 160 caracteres después de recortar espacios. No pueden
contener solo espacios.

### BR-VAL-03 — Identificadores

UUID de texto. Un identificador mal formado responde `400 BAD_REQUEST`.

### BR-VAL-04 — Invariantes de datos

- **INV-01:** suma de porcentajes por usuario = `10000`.
- **INV-02:** suma de asignaciones de cada ingreso = monto del ingreso.
- **INV-03:** cada usuario tiene exactamente 3 categorías.
- **INV-04:** `closing = carry_in + assigned - spent` en cada cierre.
- **INV-05:** `carry_in` de un cierre = saldo del último cierre anterior; `0` si
  no existe.
- **INV-06:** un mes cerrado no tiene ingresos ni gastos modificados.
- **INV-07:** no existen montos negativos en ingresos, gastos ni asignaciones.
- **INV-08:** la deuda no se netea entre categorías.
- **INV-09:** existe como máximo un cierre por usuario-mes.
- **INV-10:** la suma de porcentajes usados en un ingreso = `10000`.
- **INV-11:** el MCP no expone herramientas de escritura.

Estas invariantes MUST verificarse en pruebas de integridad y en las pruebas de
dominio.

## 11. Ejemplos numéricos

### Ejemplo 1 — Reparto exacto sin residuo

Ingreso `$3,000.00` = `300000` centavos, porcentajes 50/30/20:

- Categoría 1: `300000 * 5000 / 10000 = 150000` → `$1,500.00`
- Categoría 2: `300000 * 3000 / 10000 = 90000` → `$900.00`
- Categoría 3: `300000 * 2000 / 10000 = 60000` → `$600.00`

Suma: `$3,000.00`.

### Ejemplo 2 — Mayor residuo

Ingreso `$100.01` = `10001` centavos, porcentajes 50/30/20:

- raw: `5000.5`, `3000.3`, `2000.2`
- bases: `5000 + 3000 + 2000 = 10000`
- residuo: `1` centavo
- mayor residuo: categoría 1 (`0.5`)
- Asignaciones: `5001`, `3000`, `2000` → `$50.01`, `$30.00`, `$20.00`

### Ejemplo 3 — Sobregiro y deuda

Mes enero, ingreso `$3,000.00`, porcentajes 50/30/20:
asignado `1500 / 900 / 600`.

Gastos: `1600 / 800 / 500`.
Disponible: `-100 / +100 / +100`.
Cierre: categoría 1 debe `$100.00`; categorías 2 y 3 tienen `$100.00` de
sobrante cada una.

### Ejemplo 4 — Pago de deuda

Febrero, ingreso `$3,000.00`, arrastre `-100 / +100 / +100`.
Disponible inicial: `1400 / 1000 / 700`.

Si gasta `1300 / 900 / 600`, cierre: `+100 / +100 / +100`. La deuda quedó pagada
y el sobrante se arrastra.

Si gasta `1500 / 900 / 600`, cierre: `-100 / +100 / +100`. La deuda de `$100`
persiste.

### Ejemplo 5 — Cambio de porcentajes solo para ingresos nuevos

Ingreso existente de `$1,000.00` con 50/30/20: `500 / 300 / 200`.
El usuario cambia a 40/40/20. El ingreso existente **sigue** en
`500 / 300 / 200`. Un ingreso nuevo de `$1,000.00` se reparte `400 / 400 / 200`.
Un mes cerrado anterior conserva sus montos originales.

### Ejemplo 6 — Cierre en orden cronológico

Enero tiene ingreso `$3,000.00` y gastos `1600 / 800 / 500`, pero sigue abierto.
Febrero tiene movimientos. Al intentar cerrar febrero, la API responde
`409 MONTH_STATE_CONFLICT` porque enero no está cerrado. Después de cerrar enero
en `-100 / +100 / +100`, febrero puede cerrarse y usa ese arrastre.

## 12. Casos límite

| Caso | Resultado |
| --- | --- |
| Porcentajes 100/0/0 | Válido; todo el ingreso va a la categoría 1. |
| Porcentaje 0% | Válido; esa categoría recibe `0` en el reparto. |
| Ingreso de `$0.01` con 50/30/20 | `1 / 0 / 0` por mayor residuo (desempate por posición). |
| Ingreso de `$0.01` con 33.33/33.33/33.34 | `0 / 0 / 1` (mayor residuo va a la categoría 3). |
| Mes sin ingresos, con gastos | Disponible negativo; al cerrar se vuelve deuda. |
| Mes sin movimientos | No requiere cierre; el arrastre viene del último cierre anterior. |
| Deuda de `$100` durante tres meses | Permanece hasta que un cierre deje saldo `>= 0`. |
| Gasto en mes cerrado | `409 MONTH_CLOSED`. |
| Fecha futura | `422 FUTURE_DATE`. |
| Porcentajes que suman 99.99% | `422 PERCENTAGES_SUM_INVALID`. |
| Cuarta categoría | Imposible por API y por modelo. |
| Recurso de otro usuario | `404 NOT_FOUND`. |
| Cierre repetido | Devuelve el cierre existente; no duplica. |
| Cierre posterior con mes anterior con movimientos abierto | `409 MONTH_STATE_CONFLICT`. |
| Dashboard con mes anterior con movimientos abierto | `409 MONTH_STATE_CONFLICT`. |
| Cambio de porcentajes con ingresos existentes | No recalcula; solo afecta ingresos nuevos. |
| MCP sin `FINANZAS_USER_ID` | Falla cerrado; no devuelve datos. |

## 13. Versión 2 (fuera del MVP)

Estas capacidades están aprobadas como backlog, pero **no se implementan** sin
issue, migración y pruebas propias. No deben bloquear el MVP.

### BR-REA-01 — Reapertura explícita

Solo se puede reabrir un mes cerrado, no futuro, con confirmación explícita. El
mes pasa a abierto; su cierre anterior queda registrado como `reopened` y se
conservan los eventos de auditoría.

### BR-REA-02 — Efecto en meses posteriores

Al reabrir `m`, los cierres posteriores existentes MUST recalcularse
automáticamente con el saldo actual de `m` y marcarse como `provisional`. No se
borran ni se reabren. Al volver a cerrar `m`, se recalculan de nuevo y quedan
definitivos.

### BR-REA-03 — Datos del mes reabierto

La reapertura y los cambios de porcentajes NO recalculan por sí solos las
asignaciones de los ingresos existentes. Se conservan las asignaciones y los
porcentajes guardados; los porcentajes nuevos solo afectan ingresos nuevos.

### BR-REA-04 — Cambios en mes abierto con cierres posteriores

Cualquier alta, edición o eliminación de ingreso o gasto en un mes abierto que
tenga cierres posteriores MUST disparar el recálculo provisional de esos cierres.
Un mes abierto cuyo arrastre provenga de un mes anterior abierto también se marca
`provisional`. El dashboard debe mostrar `provisional: true` en ambos casos.

### BR-REA-05 — Meses cerrados inmutables sin reapertura

Sin reapertura, no se pueden crear, editar ni eliminar ingresos o gastos en un
mes cerrado. La API responde `409 MONTH_CLOSED`.

### BR-REA-06 — Varios meses abiertos

Pueden coexistir varios meses abiertos. El cierre de un mes reabierto recalcula
la cadena posterior. Los cambios de porcentajes no reescriben ingresos
existentes en ningún mes.

### BR-CIE-06 — Cierre automático

Al acceder a un mes nuevo (dashboard, lista de meses, ingresos, gastos o cierre),
el sistema MUST cerrar en orden los meses anteriores al mes en curso que tengan
movimientos y estén abiertos, siempre que no hayan sido reabiertos manualmente.
El proceso se detiene si encuentra un mes relevante abierto por reapertura y no
cierra meses posteriores hasta que ese mes se cierre. El cierre automático no
crea cierres de meses vacíos y es idempotente.

### BR-CIE-07 — Cierres posteriores

Al cerrar `m`, los cierres posteriores existentes MUST recalcularse en cascada
con el nuevo saldo de `m`, conservando su estado cerrado. Mientras `m` esté
abierto y tenga cierres posteriores, estos se marcan como `provisional` y se
recalculan ante cada cambio en `m`.

### BR-DIS-05 — Arrastre desde mes abierto

En Versión 2, el arrastre puede calcularse desde el saldo en vivo recursivo del
mes relevante anterior si está abierto. Un mes abierto intermedio no se salta. El
resultado se marca `provisional`.

### BR-SEC-01 — Rate limit

La autenticación MUST aplicar rate limit por IP y email para frenar fuerza
bruta. Superar el límite responde `429 RATE_LIMITED`. Esta capacidad es Versión 2
y no forma parte de las puertas del MVP.

### BR-EVT-01 — Auditoría de meses

La tabla `month_events` registra cierres automáticos, cierres manuales,
reaperturas y recálculos. Los eventos son append-only y no contienen secretos ni
datos personales. Es Versión 2.

## 14. Matriz de trazabilidad

### MVP

| Regla | Criterios |
| --- | --- |
| BR-CAT-01..07 | AC-CAT-01..07 |
| BR-INC-01..07 | AC-INC-01..07 |
| BR-GAS-01..05 | AC-GAS-01..05 |
| BR-DIS-01..04 | AC-DASH-01..06 |
| BR-CIE-01..05 | AC-CIE-01..06 |
| BR-DEU-01..05 | AC-DEU-01..05 |
| BR-MES-01..04 | AC-MES-01..04 |
| BR-AUT-01..05 | AC-AUTH-01..05 |
| BR-IA-01..06 | AC-IA-01..05 |
| BR-VAL-01..04 | AC-VAL-01..04 |

### Versión 2

| Regla | Criterios |
| --- | --- |
| BR-REA-01..06 | AC-REA-01..07 |
| BR-CIE-06..07 | AC-V2-CIE-01..02 |
| BR-DIS-05 | AC-V2-DASH-01..02 |
| BR-SEC-01 | AC-V2-SEC-01 |
| BR-EVT-01 | AC-V2-EVT-01 |
