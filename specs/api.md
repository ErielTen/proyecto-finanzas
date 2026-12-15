# Contrato de API REST

| Campo | Valor |
| --- | --- |
| Versión | 1.1 |
| Fecha | 2026-12-15 |
| Estado | Aprobado para MVP; Versión 2 documentada |
| Base | `/api` |
| Formato | JSON UTF-8, `camelCase` |
| Autenticación | JWT en cookie `finanzas_session` |

## 1. Convenciones

- Todas las rutas viven bajo `/api`. No hay versionado en el MVP.
- Las peticiones de escritura MUST enviar `Content-Type: application/json`.
- Los montos viajan como **enteros de centavos** (`amountCents`).
- Los porcentajes viajan como **enteros de puntos base** (`percentageBp`);
  `10000` = `100.00%`.
- Fechas de negocio: `YYYY-MM-DD`. Meses: `YYYY-MM`. Timestamps: ISO 8601 UTC.
- Identificadores: UUID en texto.
- Respuestas de error uniformes:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Los datos enviados no son válidos.",
    "details": [
      { "field": "amountCents", "message": "Debe ser un entero positivo." }
    ]
  }
}
```

- `code` es estable y en inglés; `message` es visible y en español.
- El servidor es la autoridad de cálculo. El cliente no envía asignaciones,
  saldos, deuda ni resultados de cierre.
- El cierre es **manual**, con `confirm: true`, en orden cronológico. No hay
  cierre automático en el MVP.
- Las rutas autenticadas filtran por el usuario del JWT. Un recurso ajeno
  responde `404`, nunca `403`.

## 2. Autenticación

Cookie de sesión:

| Atributo | Valor |
| --- | --- |
| Nombre | `finanzas_session` |
| Contenido | JWT HS256 firmado |
| `HttpOnly` | Sí |
| `SameSite` | `Lax` |
| `Secure` | Sí en producción |
| `Path` | `/` |
| Vigencia | 7 días |

### POST `/api/auth/register`

Crea el usuario y sus tres categorías iniciales, inicia sesión y establece la
cookie.

```json
{
  "email": "ana@example.com",
  "password": "secreto123"
}
```

Respuesta `201`:

```json
{
  "user": {
    "id": "6f2c0f1e-6d7a-4f0e-9c2b-2f6a1d8e4b10",
    "email": "ana@example.com",
    "createdAt": "2026-12-15T14:03:11.000Z"
  }
}
```

Errores: `409 EMAIL_ALREADY_EXISTS`, `422 VALIDATION_ERROR`.

### POST `/api/auth/login`

```json
{
  "email": "ana@example.com",
  "password": "secreto123"
}
```

Respuesta `200`: mismo objeto `user` y cookie nueva.
Errores: `401 INVALID_CREDENTIALS`, `422 VALIDATION_ERROR`.

El rate limit es Versión 2 (`429 RATE_LIMITED`); no forma parte del MVP.

### POST `/api/auth/logout`

Respuesta `204` sin cuerpo. Elimina la cookie.

### GET `/api/auth/me`

Respuesta `200`:

```json
{
  "user": {
    "id": "6f2c0f1e-6d7a-4f0e-9c2b-2f6a1d8e4b10",
    "email": "ana@example.com",
    "createdAt": "2026-12-15T14:03:11.000Z"
  }
}
```

Sin sesión: `401 UNAUTHENTICATED`.

## 3. Categorías y porcentajes

### GET `/api/categories`

Respuesta `200`:

```json
{
  "data": [
    {
      "id": "c1a7f7b0-1c2d-4e3f-8a9b-0c1d2e3f4a5b",
      "name": "Necesidades",
      "position": 1,
      "percentageBp": 5000
    },
    {
      "id": "d2b8e8c1-2d3e-4f40-9b0c-1d2e3f4a5b6c",
      "name": "Gustos",
      "position": 2,
      "percentageBp": 3000
    },
    {
      "id": "e3c9f9d2-3e4f-4051-ac1d-2e3f4a5b6c7d",
      "name": "Ahorro",
      "position": 3,
      "percentageBp": 2000
    }
  ],
  "sumPercentageBp": 10000
}
```

### PUT `/api/categories`

Actualiza nombres y porcentajes de las tres categorías en una sola transacción.
Requiere exactamente 3 elementos con los IDs del usuario.

```json
{
  "categories": [
    { "id": "c1a7f7b0-1c2d-4e3f-8a9b-0c1d2e3f4a5b", "name": "Vivienda", "percentageBp": 5000 },
    { "id": "d2b8e8c1-2d3e-4f40-9b0c-1d2e3f4a5b6c", "name": "Ocio", "percentageBp": 3000 },
    { "id": "e3c9f9d2-3e4f-4051-ac1d-2e3f4a5b6c7d", "name": "Ahorro", "percentageBp": 2000 }
  ]
}
```

Respuesta `200`:

```json
{
  "data": [ /* las 3 categorías actualizadas */ ],
  "sumPercentageBp": 10000
}
```

Reglas:

- La suma MUST ser `10000`; cada valor `0..10000`.
- Los ingresos existentes **no se recalculan**: conservan sus asignaciones y
  porcentajes guardados.
- Los ingresos nuevos usan los porcentajes vigentes.
- Errores: `422 PERCENTAGES_SUM_INVALID`, `422 VALIDATION_ERROR`,
  `409 CATEGORY_NAME_ALREADY_EXISTS`, `404 NOT_FOUND` si un ID no pertenece al
  usuario.

## 4. Ingresos

### GET `/api/incomes?month=YYYY-MM`

`month` es opcional; por defecto, el mes en curso. Respuesta `200`:

```json
{
  "month": "2026-12",
  "data": [
    {
      "id": "f4d0a0e3-4f50-4162-bd2e-3f4a5b6c7d8e",
      "amountCents": 300000,
      "occurredOn": "2026-12-01",
      "month": "2026-12",
      "description": "Salario",
      "allocations": [
        { "categoryId": "c1a7...", "categoryName": "Vivienda", "percentageBp": 5000, "amountCents": 150000 },
        { "categoryId": "d2b8...", "categoryName": "Ocio", "percentageBp": 3000, "amountCents": 90000 },
        { "categoryId": "e3c9...", "categoryName": "Ahorro", "percentageBp": 2000, "amountCents": 60000 }
      ],
      "createdAt": "2026-12-01T13:00:00.000Z",
      "updatedAt": "2026-12-01T13:00:00.000Z"
    }
  ],
  "totals": { "amountCents": 300000 }
}
```

### POST `/api/incomes`

```json
{
  "amountCents": 300000,
  "occurredOn": "2026-12-01",
  "description": "Salario"
}
```

- `occurredOn` es opcional; por defecto, hoy en `America/Panama`.
- `description` es opcional, máximo 160 caracteres.
- El reparto lo calcula el servidor con los porcentajes vigentes y mayor
  residuo.

Respuesta `201`: el ingreso con sus tres `allocations`.

Errores: `409 MONTH_CLOSED`, `422 FUTURE_DATE`, `422 VALIDATION_ERROR`.

### GET `/api/incomes/:id`

Respuesta `200`: el ingreso con `allocations`. Ajeno o inexistente: `404`.

### PATCH `/api/incomes/:id`

Campos opcionales: `amountCents`, `occurredOn`, `description`.

- Si cambia el monto, se recalculan las asignaciones con los porcentajes
  guardados en ese ingreso, no con los porcentajes actuales.
- Si cambia la fecha a otro mes abierto, el ingreso se mueve y conserva sus
  asignaciones.
- Si la fecha cambia a un mes cerrado, `409 MONTH_CLOSED`.

Respuesta `200`: ingreso actualizado.

### DELETE `/api/incomes/:id`

Respuesta `204`. Solo en mes abierto; si no, `409 MONTH_CLOSED`.

## 5. Gastos

### GET `/api/expenses?month=YYYY-MM`

Respuesta `200`:

```json
{
  "month": "2026-12",
  "data": [
    {
      "id": "a5e1b1f4-5061-4273-ce3f-4a5b6c7d8e9f",
      "categoryId": "c1a7...",
      "categoryName": "Vivienda",
      "amountCents": 160000,
      "occurredOn": "2026-12-05",
      "month": "2026-12",
      "description": "Alquiler",
      "createdAt": "2026-12-05T15:00:00.000Z",
      "updatedAt": "2026-12-05T15:00:00.000Z"
    }
  ],
  "totals": { "amountCents": 160000 }
}
```

### POST `/api/expenses`

```json
{
  "categoryId": "c1a7f7b0-1c2d-4e3f-8a9b-0c1d2e3f4a5b",
  "amountCents": 160000,
  "occurredOn": "2026-12-05",
  "description": "Alquiler"
}
```

- No se valida contra el disponible: el sobregiro está permitido.
- `occurredOn` por defecto, hoy; no futuro.
- `description` opcional, máximo 160.

Respuesta `201`: el gasto. Errores: `409 MONTH_CLOSED`, `422 FUTURE_DATE`,
`422 VALIDATION_ERROR`, `404 NOT_FOUND` si la categoría no es del usuario.

### GET `/api/expenses/:id`

Respuesta `200`: el gasto. Ajeno o inexistente: `404`.

### PATCH `/api/expenses/:id`

Campos opcionales: `categoryId`, `amountCents`, `occurredOn`, `description`.
Mover de categoría recalcula ambos disponibles. Solo mes abierto.

### DELETE `/api/expenses/:id`

Respuesta `204`. Solo mes abierto.

## 6. Meses y cierre

### GET `/api/months?limit=12`

Devuelve los últimos meses con cierre o movimientos, más el mes en curso.
`limit` entre 1 y 24; por defecto 12.

```json
{
  "data": [
    {
      "month": "2026-12",
      "status": "open",
      "closedAt": null,
      "debtCents": 10000,
      "surplusCents": 20000
    },
    {
      "month": "2026-11",
      "status": "closed",
      "closedAt": "2026-12-01T05:00:00.000Z",
      "debtCents": 0,
      "surplusCents": 35000
    }
  ]
}
```

`status`: `open` | `closed`. No hay estados provisionales en el MVP.

### GET `/api/months/:month`

```json
{
  "month": "2026-12",
  "status": "open",
  "canClose": true,
  "closure": null
}
```

- `canClose` es `true` si el mes está abierto, no es futuro y no hay un mes
  anterior con movimientos sin cierre.
- Si existe un cierre, `closure` incluye `closedAt` y los saldos por categoría;
  si el mes nunca se cerró, es `null`.
- Un mes futuro responde `422 FUTURE_MONTH`.

### POST `/api/months/:month/close`

```json
{ "confirm": true }
```

- `confirm: true` es obligatorio en todos los cierres.
- Cierra el mes y calcula `carry_in + assigned - spent` por categoría.
- Es idempotente: si ya está cerrado, devuelve `200` con el cierre existente.
- No cierra automáticamente meses anteriores ni recalcula cierres posteriores.
- Si existe un mes anterior con movimientos sin cierre, responde
  `409 MONTH_STATE_CONFLICT`; primero se cierra ese mes.
- Después del cierre, el mes es inmutable.

Respuesta `200`:

```json
{
  "month": "2026-12",
  "status": "closed",
  "closedAt": "2026-12-15T20:00:00.000Z",
  "categories": [
    {
      "categoryId": "c1a7...",
      "categoryName": "Vivienda",
      "percentageBp": 5000,
      "carryInCents": -10000,
      "assignedCents": 150000,
      "spentCents": 160000,
      "availableCents": -20000,
      "debtCents": 20000
    }
  ],
  "totals": {
    "carryInCents": 10000,
    "assignedCents": 300000,
    "spentCents": 290000,
    "availableCents": 20000,
    "debtCents": 20000,
    "surplusCents": 40000
  }
}
```

El ejemplo muestra solo la primera categoría; la respuesta real incluye las
tres. `percentageBp` es el porcentaje vigente al cerrar y es informativo; las
asignaciones reales están en `income_allocations`. Errores:
`409 MONTH_STATE_CONFLICT`, `422 CONFIRMATION_REQUIRED`, `422 FUTURE_MONTH`.

### POST `/api/months/:month/reopen` (Versión 2)

No existe en el MVP. Ver sección 13.

## 7. Dashboard

### GET `/api/dashboard?month=YYYY-MM`

`month` opcional; por defecto, el mes en curso. Mes cerrado: lee el cierre. Mes
abierto: calcula en vivo con el arrastre del último cierre. Mes futuro:
`422 FUTURE_MONTH`. Si hay un mes anterior con movimientos sin cierre:
`409 MONTH_STATE_CONFLICT`.

```json
{
  "month": "2026-12",
  "status": "open",
  "currency": "USD",
  "categories": [
    {
      "categoryId": "c1a7...",
      "categoryName": "Vivienda",
      "position": 1,
      "percentageBp": 5000,
      "carryInCents": -10000,
      "assignedCents": 150000,
      "spentCents": 160000,
      "availableCents": -20000,
      "debtCents": 20000
    },
    {
      "categoryId": "d2b8...",
      "categoryName": "Ocio",
      "position": 2,
      "percentageBp": 3000,
      "carryInCents": 10000,
      "assignedCents": 90000,
      "spentCents": 80000,
      "availableCents": 20000,
      "debtCents": 0
    },
    {
      "categoryId": "e3c9...",
      "categoryName": "Ahorro",
      "position": 3,
      "percentageBp": 2000,
      "carryInCents": 10000,
      "assignedCents": 60000,
      "spentCents": 50000,
      "availableCents": 20000,
      "debtCents": 0
    }
  ],
  "totals": {
    "carryInCents": 10000,
    "assignedCents": 300000,
    "spentCents": 290000,
    "availableCents": 20000,
    "debtCents": 20000,
    "surplusCents": 40000
  }
}
```

`debtCents = max(0, -availableCents)`. Los totales son informativos y no netean
categorías. No hay `isProvisional` en el MVP.

## 8. Códigos de estado y errores

| HTTP | Código | Cuándo |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | JSON malformado, UUID inválido, mes inválido |
| 401 | `UNAUTHENTICATED` | Falta sesión o JWT inválido/expirado |
| 401 | `INVALID_CREDENTIALS` | Email o contraseña incorrectos |
| 404 | `NOT_FOUND` | Recurso inexistente o de otro usuario |
| 409 | `EMAIL_ALREADY_EXISTS` | Registro con email existente |
| 409 | `CATEGORY_NAME_ALREADY_EXISTS` | Nombre de categoría duplicado en el usuario |
| 409 | `MONTH_CLOSED` | Movimiento en mes cerrado |
| 409 | `MONTH_STATE_CONFLICT` | Meses anteriores con movimientos sin cierre |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Escritura sin `application/json` |
| 422 | `VALIDATION_ERROR` | Campo inválido; incluye `details` |
| 422 | `PERCENTAGES_SUM_INVALID` | Porcentajes distintos de 100.00% |
| 422 | `CONFIRMATION_REQUIRED` | Cierre sin `confirm: true` |
| 422 | `FUTURE_DATE` | Fecha de movimiento futura |
| 422 | `FUTURE_MONTH` | Mes futuro en dashboard/cierre |
| 500 | `INTERNAL_ERROR` | Fallo inesperado; sin detalles internos |

`MONTH_NOT_CLOSED` y `429 RATE_LIMITED` son Versión 2.

## 9. Validaciones

| Campo | Regla |
| --- | --- |
| `email` | Formato válido, máximo 254, normalizado a minúsculas |
| `password` | 8 a 72 caracteres y máximo 72 bytes UTF-8 |
| `name` | 1 a 40, recortado, único por usuario sin distinguir mayúsculas |
| `percentageBp` | Entero `0..10000`; suma exacta `10000` |
| `amountCents` | Entero `1..9_999_999_999` |
| `occurredOn` | `YYYY-MM-DD` válida, no futura en `America/Panama` |
| `month` | `YYYY-MM` válido, no futuro donde aplique |
| `description` | Máximo 160, recortada |
| `limit` | Entero `1..24` |

`reason` y el rate limit son Versión 2.

## 10. Idempotencia y concurrencia

- `POST /api/months/:month/close` es idempotente por usuario-mes.
- No hay endpoint de reapertura en el MVP.
- Ingresos y gastos no usan `Idempotency-Key` en el MVP; la UI deshabilita el
  botón mientras la petición está en curso. Un doble POST puede duplicar el
  movimiento y el usuario debe eliminarlo.
- Los cierres usan `BEGIN IMMEDIATE`; dos cierres concurrentes del mismo mes
  producen uno solo y el otro devuelve el cierre existente.
- Toda escritura que dependa del estado del mes MUST verificar el estado dentro
  de la transacción.

## 11. Ejemplos de uso

```bash
# Registro y cookie
curl -i -c cookies.txt -H "Content-Type: application/json" \
  -d '{"email":"ana@example.com","password":"secreto123"}' \
  http://localhost:3000/api/auth/register

# Configurar porcentajes
curl -i -b cookies.txt -H "Content-Type: application/json" \
  -X PUT -d '{"categories":[
    {"id":"<id1>","name":"Vivienda","percentageBp":5000},
    {"id":"<id2>","name":"Ocio","percentageBp":3000},
    {"id":"<id3>","name":"Ahorro","percentageBp":2000}
  ]}' http://localhost:3000/api/categories

# Registrar ingreso de $3,000.00
curl -i -b cookies.txt -H "Content-Type: application/json" \
  -d '{"amountCents":300000,"occurredOn":"2026-12-01","description":"Salario"}' \
  http://localhost:3000/api/incomes

# Registrar gasto de $1,600.00
curl -i -b cookies.txt -H "Content-Type: application/json" \
  -d '{"categoryId":"<id1>","amountCents":160000,"occurredOn":"2026-12-05","description":"Alquiler"}' \
  http://localhost:3000/api/expenses

# Dashboard y cierre manual
curl -b cookies.txt http://localhost:3000/api/dashboard
curl -i -b cookies.txt -H "Content-Type: application/json" \
  -d '{"confirm":true}' -X POST \
  http://localhost:3000/api/months/2026-12/close
```

## 12. Servidor MCP de solo lectura (IA)

El MVP incluye un servidor MCP local, separado de la API REST, que expone el
resumen mensual a un cliente de IA. No es un endpoint HTTP.

| Atributo | Valor |
| --- | --- |
| Nombre | `finanzas` |
| Transporte | `stdio` |
| Alcance | Local, un usuario por proceso |
| Usuario | Variable `FINANZAS_USER_ID` (UUID) |
| Base | `DATABASE_PATH`, abierta en modo `readonly` |
| Herramientas | Solo `get_month_summary` |

### Herramienta `get_month_summary`

Entrada:

```json
{ "month": "2026-12" }
```

`month` es opcional; por defecto, el mes en curso. Salida: el mismo objeto que
`GET /api/dashboard`, con `currency`, `status`, categorías y totales. No incluye
email, tokens, ruta de la base ni datos de otros usuarios.

Errores:

| Código | Cuándo |
| --- | --- |
| `USER_NOT_CONFIGURED` | Falta `FINANZAS_USER_ID` o no es un UUID |
| `INVALID_MONTH` | Formato de mes inválido |
| `FUTURE_MONTH` | Mes futuro |
| `MONTH_STATE_CONFLICT` | Mes anterior con movimientos sin cierre |
| `INTERNAL_ERROR` | Fallo inesperado, sin detalles internos |

Reglas:

- Solo lectura: no hay `create`, `update`, `delete`, SQL libre ni cambios de
  configuración.
- La herramienta no acepta `user_id`; el alcance viene del proceso.
- El servidor no escribe logs con montos, email, tokens ni secretos.
- La skill `.opencode/skills/analisis-financiero/` usa esta herramienta y no
  sustituye sus cifras por estimaciones.

## 13. Versión 2 (fuera del MVP)

No se implementa sin issue, migración y pruebas propias.

### POST `/api/months/:month/reopen`

```json
{ "confirm": true, "reason": "Corregir gasto duplicado" }
```

- Solo meses cerrados, no futuros.
- `confirm: true` obligatorio; `reason` opcional, máximo 200.
- El mes queda abierto; su cierre se marca `reopened`.
- Los cierres posteriores se recalculan y quedan `provisional`.

Respuesta `200`:

```json
{
  "month": "2026-12",
  "status": "open",
  "recalculatedClosures": ["2027-01", "2027-02"]
}
```

Errores: `409 MONTH_NOT_CLOSED`, `422 CONFIRMATION_REQUIRED`,
`422 FUTURE_MONTH`.

### Campos y errores futuros

- `GET /api/months` y `GET /api/months/:month` agregan `isProvisional`,
  `canReopen`, `reopenedAt` y estados `closed_provisional`.
- `GET /api/dashboard` agrega `isProvisional`.
- El cierre automático de meses anteriores se ejecuta en el borde de la API.
- El login agrega `429 RATE_LIMITED` con rate limit por IP y email.
- El cierre agrega `recalculatedClosures` y recálculo en cascada.

## 14. Trazabilidad

### MVP

| Endpoint | Reglas | Criterios |
| --- | --- | --- |
| `/api/auth/*` | BR-AUT-01..05 | AC-AUTH-01..05 |
| `/api/categories` | BR-CAT-01..07 | AC-CAT-01..07 |
| `/api/incomes` | BR-INC-01..07 | AC-INC-01..07 |
| `/api/expenses` | BR-GAS-01..05 | AC-GAS-01..05 |
| `/api/months/*` | BR-CIE-01..05, BR-DIS-01..04 | AC-CIE-01..06, AC-DASH-01..06 |
| `/api/dashboard` | BR-DIS-01..04, BR-DEU-01..05 | AC-DASH-01..06, AC-DEU-01..05 |
| MCP `get_month_summary` | BR-IA-01..06 | AC-IA-01..05 |

### Versión 2

| Endpoint | Reglas | Criterios |
| --- | --- | --- |
| `/api/months/:month/reopen` | BR-REA-01..06 | AC-REA-01..07 |
| Cierre automático | BR-CIE-06..07 | AC-V2-CIE-01..02 |
| Dashboard provisional | BR-DIS-05 | AC-V2-DASH-01..02 |
| Login rate limit | BR-SEC-01 | AC-V2-SEC-01 |
