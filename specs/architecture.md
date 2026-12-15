# Arquitectura

| Campo | Valor |
| --- | --- |
| Versión | 1.1 |
| Fecha | 2026-12-15 |
| Estado | Aprobado para MVP; Versión 2 documentada |
| Autor | Bootstrap (orquestador) |
| Diagrama fuente | `specs/architecture-original.png` |

## 1. Contexto

Aplicación web monolítica de finanzas personales. El usuario reparte ingresos
entre tres categorías, registra gastos y cierra meses manualmente con arrastre de
sobrante o deuda por categoría. El MVP es local, de un solo proceso y con SQLite.
Incluye un servidor MCP local de solo lectura para que una IA explique el resumen
mensual.

La arquitectura conserva las tres capas del diagrama original y agrega dos
componentes del MVP:

```mermaid
flowchart LR
  U[Usuario] -->|HTTPS/JSON| C[Capa cliente<br/>Nuxt + Nuxt UI]
  C -->|REST /api| B[Capa backend<br/>Nitro: auth, categorías,<br/>ingresos, gastos, cierres]
  B -->|SQL| D[(SQLite<br/>usuarios, categorías,<br/>ingresos, gastos, cierres)]
  B --> S[Servicios de dominio<br/>reparto, saldos, deuda]
  M[Servidor MCP local<br/>solo lectura] -->|readonly| D
  A[Cliente de IA + skill<br/>analisis-financiero] -->|stdio| M
  R[Agentes de opencode<br/>requisitos · diseño · código<br/>pruebas · revisión · documentación] -.proceso.-> C
  X[Versión 2<br/>reapertura · cascada · cierre automático<br/>rate limit · month_events] -.no implementar.-> B
```

El diagrama original etiqueta el servicio de porcentajes como “valida suma
≤ 100%”. Esa etiqueta quedó obsoleta: la regla aprobada es **suma exactamente
100%** (BR-CAT-04). Se documenta la discrepancia para que no se implemente el
límite antiguo.

## 2. Objetivos y restricciones

### Objetivos

- Cálculos de dinero deterministas y auditables.
- Deuda y sobrante aislados por categoría.
- Cierre manual, atómico y en orden cronológico.
- Autenticación simple y aislamiento estricto por usuario.
- Asistente de IA de solo lectura que no pueda modificar datos.
- Base de código pequeña, tipada, testeable y con CI.

### Restricciones

- Nuxt + TypeScript, API REST en Nitro, SQLite y Vitest.
- Una sola instancia; no hay servicios externos ni colas.
- Moneda USD, locale `es-PA`, zona de negocio `America/Panama`.
- Sin reapertura, cascada, cierres provisionales, cierre automático ni rate limit
  en el MVP; son Versión 2.
- Repositorio público: sin secretos ni datos personales.
- Sin historial avanzado, reportes, alertas ni exportaciones en el MVP.

## 3. Stack

| Capa | Tecnología | Uso |
| --- | --- | --- |
| Framework | Nuxt 4.x | SSR/SPA, enrutado y servidor Nitro |
| UI | Vue 3.5 + Nuxt UI 4.x + Tailwind 4.x | Componentes y estilos |
| Lenguaje | TypeScript 5.x estricto | Cliente y servidor |
| API | Nitro (`server/api`) | REST JSON bajo `/api` |
| Validación | Zod | Entrada, salida y tipos derivados |
| Persistencia | Drizzle ORM + better-sqlite3 | Esquema, consultas y migraciones |
| Auth | `jose` (JWT HS256) + bcrypt | Cookie `HttpOnly` y hash de contraseña |
| MCP | SDK de Model Context Protocol para Node | Servidor local de solo lectura |
| Pruebas | Vitest + `@nuxt/test-utils` | Dominio, API e integración |
| Calidad | ESLint + `nuxt typecheck` | Lint y tipos |
| CI | GitHub Actions | Lint, typecheck y pruebas en cada PR |
| Git | GitHub CLI (`gh`) | Issues, ramas, PR y merges |

Las versiones exactas se fijarán en `package.json` al implementar. No se agregan
dependencias fuera de este stack sin justificación y aprobación.

## 4. Capas y responsabilidades

### 4.1 Cliente (`app/`)

- Páginas: login, registro, onboarding de porcentajes, dashboard, ingresos,
  gastos y cierre.
- Componentes de presentación con `<script setup lang="ts">`.
- Composables para llamadas a `/api` y estado de sesión.
- Formatea montos con `Intl.NumberFormat('es-PA', { currency: 'USD' })`.
- No calcula saldos, deuda ni reparto. Solo muestra lo que devuelve la API.
- No hay acciones de reapertura en el MVP.

### 4.2 API (`server/api/`)

- Expone endpoints REST, valida con Zod y traduce errores de dominio a HTTP.
- Exige autenticación y resuelve `user_id` desde el JWT.
- No contiene fórmulas de negocio; delega en `server/services`.
- No ejecuta cierre automático en el MVP. El cierre es una acción explícita.

### 4.3 Dominio (`server/services/` y `shared/domain/`)

Funciones puras y deterministas:

- `allocateIncome(amountCents, percentagesBp)` → asignaciones por categoría.
- `computeAvailable(carryIn, assigned, spent)`.
- `computeClosing(carryIn, assigned, spent)`.
- `computeMonthlySummary(month, data)` → resumen compartido por dashboard y MCP.
- Validadores de porcentajes, fechas y meses.

Los servicios con acceso a datos orquestan transacciones, pero las fórmulas
permanecen puras para probarlas sin SQLite. No existe `computeCascade` en el MVP;
es Versión 2.

### 4.4 Persistencia (`server/database/`)

- Esquema Drizzle y migraciones generadas con `drizzle-kit`.
- Repositorios por agregado: usuarios, categorías, ingresos, gastos, cierres.
- Toda consulta incluye `user_id`.
- SQLite con `PRAGMA foreign_keys = ON`, `journal_mode = WAL`,
  `busy_timeout = 5000`, `synchronous = NORMAL`.
- El cierre manual usa `BEGIN IMMEDIATE` para serializar escrituras.
- No hay columnas de reapertura ni tabla `month_events` en el MVP.

### 4.5 MCP de solo lectura (`mcp/`)

- Proceso Node separado, transporte `stdio`, sin puerto de red.
- Abre SQLite con `readonly: true`.
- Requiere `FINANZAS_USER_ID`; toda consulta filtra por ese usuario.
- Expone una sola herramienta: `get_month_summary`.
- No expone escritura, SQL libre, archivos ni configuración.
- Reutiliza `computeMonthlySummary` para no divergir del dashboard.
- No registra montos, email, tokens, ruta de la base ni secretos.

### 4.6 Contratos compartidos (`shared/`)

- Esquemas Zod de request/response.
- Tipos inferidos (`z.infer`) reutilizados por API, cliente y MCP.
- Constantes de dominio: límites de monto, porcentajes, longitud de textos.

## 5. Estructura de carpetas prevista

```
.github/
  workflows/
    ci.yml
.opencode/
  agents/
  skills/
    analisis-financiero/
      SKILL.md
app/
  components/
  composables/
  layouts/
  pages/
    index.vue
    login.vue
    register.vue
    dashboard.vue
    categories.vue
    incomes.vue
    expenses.vue
    months.vue
  app.vue
server/
  api/
    auth/
    categories/
    incomes/
    expenses/
    months/
    dashboard/
  database/
    schema.ts
    client.ts
    repositories/
    migrations/
  services/
    auth.service.ts
    categories.service.ts
    incomes.service.ts
    expenses.service.ts
    months.service.ts
    dashboard.service.ts
  utils/
    auth.ts
    errors.ts
    dates.ts
    money.ts
mcp/
  server.ts
  tools/
    get-month-summary.ts
shared/
  domain/
    allocation.ts
    balances.ts
    closing.ts
    summary.ts
    percentages.ts
  schemas/
    auth.ts
    categories.ts
    incomes.ts
    expenses.ts
    months.ts
    summary.ts
  types/
tests/
  unit/
  api/
  mcp/
  fixtures/
drizzle.config.ts
nuxt.config.ts
package.json
specs/
```

La estructura es una guía; los nombres exactos pueden ajustarse sin cambiar los
contratos de las specs. `mcp/` no existe todavía: es parte de la fase de
implementación.

## 6. Flujos principales

### 6.1 Registro e inicio de sesión

1. `POST /api/auth/register` valida email y contraseña.
2. En una transacción se crea el usuario con hash bcrypt, las 3 categorías
   iniciales y sus porcentajes 50/30/20.
3. Se emite JWT y se establece la cookie `HttpOnly`.
4. `POST /api/auth/login` verifica hash y emite una cookie nueva.
5. El cliente consulta `GET /api/auth/me` para hidratar la sesión.
6. No hay rate limit en el MVP; es Versión 2.

### 6.2 Registro de ingreso

1. La API valida sesión, monto, fecha y que el mes esté abierto.
2. El servicio de dominio reparte con mayor residuo usando los porcentajes
   vigentes.
3. En una transacción se guarda el ingreso y sus tres asignaciones.
4. No hay cierre automático ni recálculo de meses posteriores.
5. La respuesta incluye el ingreso y sus asignaciones.

### 6.3 Registro de gasto

1. Valida sesión, categoría propia, monto, fecha y mes abierto.
2. No verifica disponible: el sobregiro está permitido.
3. Guarda el gasto. No recalcula meses posteriores.

### 6.4 Dashboard

- Si existe un mes anterior con movimientos y sin cierre, responde
  `409 MONTH_STATE_CONFLICT`; no muestra un arrastre incompleto.
- Mes cerrado: lee `month_closures` y `month_category_balances`.
- Mes abierto: calcula en vivo `arrastre + asignado - gastado`; el arrastre sale
  del último cierre anterior. No usa saldos en vivo de meses abiertos.
- Devuelve por categoría: porcentaje, arrastre, asignado, gastado, disponible y
  deuda (`max(0, -disponible)`), más totales informativos.
- No hay `isProvisional` en el MVP.

### 6.5 Cierre manual

```mermaid
sequenceDiagram
  participant C as Cliente
  participant A as API
  participant D as Dominio
  participant DB as SQLite
  C->>A: POST /api/months/2026-01/close {confirm:true}
  A->>DB: BEGIN IMMEDIATE
  A->>DB: verificar meses anteriores con movimientos
  A->>DB: verificar que el mes esté abierto
  A->>D: computeClosing(arrastre, asignado, gastado)
  D-->>A: closing firmado por categoría
  A->>DB: insert closure + 3 balances
  A->>DB: COMMIT
  A-->>C: cierre con deuda/sobrante
```

- `confirm: true` es obligatorio en todos los cierres.
- Si un mes anterior con movimientos está abierto, responde
  `409 MONTH_STATE_CONFLICT`; no cierra automáticamente.
- Idempotente: si el mes ya está cerrado, devuelve el cierre existente.
- Un fallo en cualquier categoría revierte todo.
- El cierre es inmutable en el MVP.

### 6.6 Cambio de porcentajes

1. `PUT /api/categories` valida exactamente 3 categorías y suma 10000 bp.
2. Actualiza nombres y porcentajes.
3. No recalcula ingresos existentes ni meses abiertos.
4. Los ingresos nuevos usan los porcentajes nuevos.
5. No toca meses cerrados.

### 6.7 Resumen para IA

```mermaid
sequenceDiagram
  participant U as Usuario
  participant AI as Cliente de IA
  participant S as Skill analisis-financiero
  participant M as Servidor MCP
  participant DB as SQLite readonly
  U->>AI: "¿Cómo voy este mes?"
  AI->>S: carga instrucciones
  S->>M: get_month_summary({month})
  M->>DB: SELECT resumen del usuario
  DB-->>M: asignado, gastado, disponible, deuda
  M-->>S: resumen en centavos
  S-->>U: explicación y recomendaciones
```

- El MCP no escribe ni modifica datos.
- La skill no inventa cifras: usa el resumen.
- La IA no puede cerrar meses, cambiar porcentajes ni alterar movimientos.

## 7. Dinero, porcentajes y fechas

- **Dinero:** entero de centavos. La UI formatea; nunca envía dólares
  decimales.
- **Porcentajes:** entero de puntos base. La UI acepta hasta 2 decimales y
  convierte a bp antes de enviar.
- **Redondeo:** mayor residuo con desempate por posición (BR-INC-04).
- **Fechas de negocio:** `YYYY-MM-DD`; el mes se deriva en
  `America/Panama`.
- **Timestamps:** ISO 8601 UTC para `created_at`, `updated_at`, `closed_at`.
- **Hoy:** se calcula en el servidor con `Intl.DateTimeFormat` o `Temporal` con
  zona `America/Panama`.

## 8. Autenticación y seguridad

- Contraseñas con bcrypt (costo 12), nunca en texto plano ni en logs.
- JWT HS256 firmado con `NUXT_JWT_SECRET` (mínimo 32 bytes), vigencia 7 días.
- Cookie `finanzas_session`: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` en
  producción.
- Sin token en `localStorage` ni en query strings.
- Validación Zod en el borde; errores sin filtrar detalles internos.
- Toda consulta filtra por `user_id`; recursos ajenos responden `404`.
- Consultas parametrizadas vía Drizzle; sin SQL concatenado.
- Repositorio público: prohibido commitear secretos, `.env`, bases SQLite,
  tokens, capturas con datos reales o datos personales.
- Los ejemplos y fixtures usan datos ficticios.
- No hay rate limit en el MVP; es Versión 2 (BR-SEC-01).
- CSRF: `SameSite=Lax` + peticiones JSON del mismo origen. No se usa token CSRF
  en el MVP; se documenta como riesgo aceptado.
- MCP local: solo lectura, `stdio`, usuario por variable de entorno, sin red.
- Logs estructurados sin email completo, tokens, contraseñas, montos ni ruta de
  la base.

## 9. Errores y observabilidad

- Formato uniforme:
  `{ error: { code, message, details? } }`.
- Códigos estables en inglés; mensajes visibles en español.
- Errores de dominio mapeados a `400`, `401`, `404`, `409`, `422`, `500`.
- Logs de servidor con `requestId`, ruta, estado y duración; sin PII.
- No se registran montos por usuario en logs de producción.
- El servidor MCP falla cerrado si falta `FINANZAS_USER_ID` y no revela la ruta
  de la base en errores.

## 10. Pruebas

| Nivel | Herramienta | Cobertura |
| --- | --- | --- |
| Dominio | Vitest | Reparto, residuo, saldos, cierre manual, validaciones |
| API | Vitest + `@nuxt/test-utils` | Auth, CRUD, cierre cronológico, aislamiento |
| Integración | SQLite temporal | Transacciones, constraints, idempotencia |
| MCP | Vitest | Solo lectura, aislamiento, resumen igual al dashboard |
| Componentes | Vitest + Vue Test Utils | Formularios y dashboard (opcional) |
| E2E | Playwright (opcional, no MVP) | Flujo completo |

Reglas:

- Cada `AC-*` del MVP crítico tiene al menos una prueba automatizada.
- El dominio puro apunta a cobertura de ramas cercana al 100%.
- Las pruebas de API usan una base temporal por suite y la eliminan al terminar.
- Los casos de dinero usan centavos enteros, nunca comparaciones flotantes.
- Las pruebas de MCP verifican que no existan herramientas de escritura.
- CI ejecuta lint, typecheck y pruebas en cada PR cuando existe `package.json`.
- No se considera terminada una tarea con pruebas rojas.

## 11. Rendimiento y operación

- Respuestas locales esperadas < 300 ms para un usuario con pocos miles de
  movimientos.
- Índices por `(user_id, year_month)` y `(user_id, category_id, year_month)`.
- SQLite en un solo archivo `data/finanzas.db`, fuera de Git.
- Copia de seguridad: checkpoint WAL y copia del archivo antes de migrar.
- Despliegue de un solo proceso Node; sin escalado horizontal en el MVP.
- Variables de entorno documentadas por nombre, nunca con valores:
  `NUXT_JWT_SECRET`, `DATABASE_PATH`, `NODE_ENV`, `FINANZAS_USER_ID`.
- CI en GitHub Actions; no hay despliegue automático en el MVP.

## 12. Riesgos técnicos y mitigaciones

| Riesgo | Mitigación |
| --- | --- |
| Cierres concurrentes duplicados | `BEGIN IMMEDIATE`, unique `(user_id, year_month)`, idempotencia |
| Cálculos inconsistentes entre cliente y servidor | Servidor autoritativo; dominio puro probado |
| Saldos obsoletos por reapertura | Fuera del MVP; la reapertura es Versión 2 con cascada y pruebas propias |
| Pérdida de datos SQLite | Copia antes de migrar; WAL; base fuera de Git |
| Compilación nativa de better-sqlite3 en Windows | Usar una versión de Node con binario precompilado; si falla, instalar toolchain C++ o evaluar `node:sqlite` con aprobación |
| JWT robado | Cookie `HttpOnly`, `Secure`, `SameSite=Lax`, vigencia de 7 días |
| Crecimiento de deuda sin control | Dashboard por categoría; sin intereses; spec clara |
| Ambigüedad de zona horaria | `America/Panama` fija en servidor y pruebas |
| Fuga de datos por el MCP | Solo lectura, local, usuario por entorno, sin logs sensibles |
| Datos personales en repo público | `.gitignore`, revisión, datos ficticios, email de commit controlado |
| CI sin `package.json` | El workflow omite calidad hasta la fase 1; no se considera verde para código |
| Scope creep | Extras y Versión 2 bloqueados por `AGENTS.md` y specs |

## 13. Decisiones de arquitectura (ADR)

| ID | Decisión | Consecuencia |
| --- | --- | --- |
| ADR-01 | Nuxt full-stack con Nitro en el mismo repositorio. | Menos infraestructura; API y UI comparten tipos. |
| ADR-02 | SQLite embebido con Drizzle y better-sqlite3. | Simple y local; no escala horizontal. |
| ADR-03 | Dinero en centavos y porcentajes en bp. | Cálculos exactos y deterministas. |
| ADR-04 | Saldo de arrastre firmado por categoría. | Unifica sobrante y deuda sin neteo. |
| ADR-05 | Asignaciones de ingreso almacenadas con su porcentaje. | Auditoría y meses cerrados inmutables. |
| ADR-06 | El servidor calcula todo; el cliente solo presenta. | Consistencia y seguridad. |
| ADR-07 | JWT en cookie `HttpOnly` en lugar de `localStorage`. | Mitiga XSS; requiere protección CSRF básica. |
| ADR-08 | No hay tabla separada de deudas; la deuda es saldo negativo del cierre. | Menos duplicación; deuda derivada y auditable. |
| ADR-09 | Cierre manual con confirmación y orden cronológico; mes cerrado inmutable. | MVP simple y predecible; sin cascada. |
| ADR-10 | Arrastre desde el último cierre anterior, no desde saldos en vivo. | Evita cálculos recursivos y cierres provisionales en el MVP. |
| ADR-11 | Cambio de porcentajes solo afecta ingresos nuevos. | No reescribe historia; asignaciones guardadas mandan. |
| ADR-12 | MCP local `stdio` de solo lectura con usuario por entorno. | La IA no puede escribir; el aislamiento depende del proceso local. |
| ADR-13 | GitHub Actions con lint, typecheck y pruebas. | Calidad reproducible en cada PR; requiere `package.json`. |
| ADR-14 | Ramas desde `develop`, PR a `develop` y merge commit. | Integración continua; `main` queda para aprobación humana. |
| ADR-15 | Repositorio público sin secretos ni datos personales. | Transparencia; exige disciplina de datos y revisión. |
| ADR-16 | Reapertura, cascada, cierres provisionales, cierre automático, `month_events` y rate limit son Versión 2. | Backlog explícito; no bloquea el MVP. |

## 14. Versión 2 (fuera del MVP)

No se implementa sin issue, migración y pruebas propias.

- **Cierre automático:** al acceder a un mes nuevo se cierran meses anteriores
  con movimientos, en orden, salvo los reabiertos manualmente.
- **Reapertura:** un mes cerrado puede volver a abierto con confirmación; su
  cierre se marca `reopened`.
- **Cascada y cierres provisionales:** los cierres posteriores se recalculan y
  quedan `provisional` hasta volver a cerrar.
- **Arrastre desde mes abierto:** el saldo en vivo de un mes abierto puede
  alimentar al siguiente, con marca `provisional`.
- **`month_events`:** auditoría append-only de cierres, reaperturas y recálculos.
- **Rate limit:** límite por IP y email en login, con `429 RATE_LIMITED`.
- **Migración:** columnas nuevas en `month_closures` y tabla `month_events`.

## 15. Trazabilidad con el diagrama original

| Elemento original | Implementación MVP |
| --- | --- |
| Login / Registro / Perfil | `/api/auth/*`, cookie JWT |
| Configuración de porcentajes | `/api/categories`, validación exacta 100% |
| Registro de ingresos | `/api/incomes`, reparto automático |
| Registro de gastos | `/api/expenses`, descuento por categoría |
| Dashboard / Resumen | `/api/dashboard`, asignado/gastado/disponible/deuda |
| Cierre de mes y deuda | `/api/months/*`, cierre manual y saldo firmado |
| Usuarios, categorías, ingresos, gastos | Tablas SQLite |
| Deudas / cierres_mes | `month_closures` + `month_category_balances` |
| Agentes de IA | `.opencode/agents/`, flujo de `AGENTS.md` |
| Asistente de IA | MCP local + skill `analisis-financiero` |
| Integraciones opcionales | Fuera del MVP |

## 16. Preguntas abiertas

No hay preguntas bloqueantes para el MVP. Las decisiones menores (valores
iniciales, límites de texto, política de contraseña) están marcadas como
supuestos en `specs/outcome.md` y `specs/ai-log.md`. Las contradicciones
detectadas al cambiar el alcance se registran en `specs/ai-log.md` (AI-003).
