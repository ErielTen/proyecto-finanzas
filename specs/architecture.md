# Arquitectura

| Campo | Valor |
| --- | --- |
| Versión | 1.0 |
| Fecha | 2026-12-15 |
| Estado | Aprobado para implementación |
| Autor | Bootstrap (orquestador) |
| Diagrama fuente | `specs/architecture-original.png` |

## 1. Contexto

Aplicación web monolítica de finanzas personales. El usuario reparte ingresos
entre tres categorías, registra gastos y cierra meses con arrastre de sobrante o
deuda por categoría. El MVP es local, de un solo proceso y con SQLite.

La arquitectura conserva las tres capas del diagrama original:

```mermaid
flowchart LR
  U[Usuario] -->|HTTPS/JSON| C[Capa cliente<br/>Nuxt + Nuxt UI]
  C -->|REST /api| B[Capa backend<br/>Nitro: auth, categorías,<br/>ingresos, gastos, cierres]
  B -->|SQL| D[(SQLite<br/>usuarios, categorías,<br/>ingresos, gastos, cierres)]
  B --> S[Servicios de dominio<br/>reparto, saldos, deuda]
  R[Agentes de IA<br/>requisitos · diseño · código<br/>pruebas · documentación] -.proceso.-> C
  X[Extras fuera del MVP<br/>historial · alertas · reportes<br/>gráficos · exportación] -.no implementar.-> B
```

El diagrama original etiqueta el servicio de porcentajes como “valida suma
≤ 100%”. Esa etiqueta quedó obsoleta: la regla aprobada es **suma exactamente
100%** (BR-CAT-04). Se documenta la discrepancia para que no se implemente el
límite antiguo.

## 2. Objetivos y restricciones

### Objetivos

- Cálculos de dinero deterministas y auditables.
- Deuda y sobrante aislados por categoría.
- Cierre y reapertura consistentes ante errores y reintentos.
- Autenticación simple y aislamiento estricto por usuario.
- Base de código pequeña, tipada y testeable.

### Restricciones

- Nuxt + TypeScript, API REST en Nitro, SQLite y Vitest.
- Una sola instancia; no hay servicios externos ni colas.
- Moneda USD, locale `es-PA`, zona de negocio `America/Panama`.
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
| Pruebas | Vitest + `@nuxt/test-utils` | Dominio, API e integración |
| Calidad | ESLint + `nuxt typecheck` | Lint y tipos |
| Git | GitHub CLI (`gh`) | Issues, ramas y PR |

Las versiones exactas se fijarán en `package.json` al implementar. No se agregan
dependencias fuera de este stack sin justificación y aprobación.

## 4. Capas y responsabilidades

### 4.1 Cliente (`app/`)

- Páginas: login, registro, onboarding de porcentajes, dashboard, ingresos,
  gastos y cierre/reapertura.
- Componentes de presentación con `<script setup lang="ts">`.
- Composables para llamadas a `/api` y estado de sesión.
- Formatea montos con `Intl.NumberFormat('es-PA', { currency: 'USD' })`.
- No calcula saldos, deuda ni reparto. Solo muestra lo que devuelve la API.

### 4.2 API (`server/api/`)

- Expone endpoints REST, valida con Zod y traduce errores de dominio a HTTP.
- Exige autenticación y resuelve `user_id` desde el JWT.
- No contiene fórmulas de negocio; delega en `server/services`.
- Aplica el cierre automático antes de operaciones dependientes del mes.

### 4.3 Dominio (`server/services/` y `shared/domain/`)

Funciones puras y deterministas:

- `allocateIncome(amountCents, percentagesBp)` → asignaciones por categoría.
- `computeAvailable(carryIn, assigned, spent)`.
- `computeClosing(carryIn, assigned, spent)`.
- `computeCascade(month, closures)`.
- Validadores de porcentajes y fechas.

Los servicios con acceso a datos orquestan transacciones, pero las fórmulas
permanecen puras para probarlas sin SQLite.

### 4.4 Persistencia (`server/database/`)

- Esquema Drizzle y migraciones generadas con `drizzle-kit`.
- Repositorios por agregado: usuarios, categorías, ingresos, gastos, cierres.
- Toda consulta incluye `user_id`.
- SQLite con `PRAGMA foreign_keys = ON`, `journal_mode = WAL`,
  `busy_timeout = 5000`, `synchronous = NORMAL`.
- Cierres y reaperturas usan `BEGIN IMMEDIATE` para serializar escrituras.

### 4.5 Contratos compartidos (`shared/`)

- Esquemas Zod de request/response.
- Tipos inferidos (`z.infer`) reutilizados por API y cliente.
- Constantes de dominio: límites de monto, porcentajes, longitud de textos.

## 5. Estructura de carpetas prevista

```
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
shared/
  domain/
    allocation.ts
    balances.ts
    closing.ts
    percentages.ts
  schemas/
    auth.ts
    categories.ts
    incomes.ts
    expenses.ts
    months.ts
  types/
tests/
  unit/
  api/
  fixtures/
drizzle.config.ts
nuxt.config.ts
package.json
specs/
```

La estructura es una guía; los nombres exactos pueden ajustarse sin cambiar los
contratos de las specs.

## 6. Flujos principales

### 6.1 Registro e inicio de sesión

1. `POST /api/auth/register` valida email y contraseña.
2. En una transacción se crea el usuario con hash bcrypt, las 3 categorías
   iniciales y sus porcentajes 50/30/20.
3. Se emite JWT y se establece la cookie `HttpOnly`.
4. `POST /api/auth/login` verifica hash y emite una cookie nueva.
5. El cliente consulta `GET /api/auth/me` para hidratar la sesión.

### 6.2 Registro de ingreso

1. La API valida sesión, monto, fecha y que el mes esté abierto.
2. Ejecuta el cierre automático de meses anteriores con movimientos.
3. El servicio de dominio reparte con mayor residuo usando los porcentajes
   vigentes.
4. En una transacción se guarda el ingreso y sus tres asignaciones.
5. Si el mes tiene cierres posteriores, se recalculan provisionalmente.
6. La respuesta incluye el ingreso y sus asignaciones.

### 6.3 Registro de gasto

1. Valida sesión, categoría propia, monto, fecha y mes abierto.
2. No verifica disponible: el sobregiro está permitido.
3. Guarda el gasto y recalcula cierres posteriores provisionales si existen.

### 6.4 Dashboard

- Mes cerrado: lee `month_closures` y `month_category_balances`; muestra
  `provisional` si depende de un mes anterior abierto.
- Mes abierto: calcula en vivo `arrastre + asignado - gastado`; el arrastre sale
  del mes relevante anterior. Si ese mes está abierto, se usa su saldo en vivo y
  el resultado se marca `provisional`.
- Devuelve por categoría: porcentaje, arrastre, asignado, gastado, disponible y
  deuda (`max(0, -disponible)`), más totales informativos.

### 6.5 Cierre de mes

```mermaid
sequenceDiagram
  participant C as Cliente
  participant A as API
  participant D as Dominio
  participant DB as SQLite
  C->>A: POST /api/months/2026-01/close
  A->>DB: BEGIN IMMEDIATE
  A->>DB: asegurar cierres anteriores
  A->>D: computeClosing(arrastre, asignado, gastado)
  D-->>A: closing firmado por categoría
  A->>DB: upsert closure + 3 balances
  A->>DB: recalcular cierres posteriores
  A->>DB: COMMIT
  A-->>C: cierre con deuda/sobrante
```

- Idempotente: si el mes ya está cerrado, devuelve el cierre existente.
- Un fallo en cualquier categoría revierte todo.
- El cierre anticipado del mes actual exige `confirm: true`.

### 6.6 Reapertura y cascada

1. `POST /api/months/:month/reopen` exige `confirm: true`.
2. El cierre del mes pasa a `reopened`; el mes queda abierto.
3. Los cierres posteriores se recalculan con el saldo actual del mes y se marcan
   `provisional`.
4. Cualquier alta/edición/eliminación en el mes abierto repite el recálculo
   provisional.
5. Al cerrar de nuevo, los posteriores se recalculan y quedan definitivos.

### 6.7 Cierre automático

- Se ejecuta en el borde de la API para operaciones que dependen del mes.
- Cierra en orden los meses anteriores al actual con movimientos, abiertos y no
  reabiertos manualmente.
- Se detiene ante un mes reabierto abierto y no cierra meses posteriores hasta
  que ese mes se cierre.
- No crea cierres de meses vacíos ni toca meses ya cerrados.
- Es idempotente y no requiere cron.

### 6.8 Cambio de porcentajes

1. `PUT /api/categories` valida exactamente 3 categorías y suma 10000 bp.
2. Actualiza nombres y porcentajes.
3. Recalcula las asignaciones de todos los ingresos de todos los meses abiertos.
4. Recalcula provisionalmente cierres posteriores si existen.
5. No toca meses cerrados.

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
- Rate limit básico en login (por IP y email) para frenar fuerza bruta.
- CSRF: `SameSite=Lax` + peticiones JSON del mismo origen. No se usa token CSRF
  en el MVP; se documenta como riesgo aceptado.
- Logs estructurados sin email completo, tokens, contraseñas ni montos.

## 9. Errores y observabilidad

- Formato uniforme:
  `{ error: { code, message, details? } }`.
- Códigos estables en inglés; mensajes visibles en español.
- Errores de dominio mapeados a `400`, `401`, `404`, `409`, `422`, `429`, `500`.
- Logs de servidor con `requestId`, ruta, estado y duración; sin PII.
- No se registran montos por usuario en logs de producción.

## 10. Pruebas

| Nivel | Herramienta | Cobertura |
| --- | --- | --- |
| Dominio | Vitest | Reparto, residuo, saldos, cierre, cascada, validaciones |
| API | Vitest + `@nuxt/test-utils` | Auth, CRUD, cierres, reaperturas, aislamiento |
| Integración | SQLite temporal | Transacciones, constraints, idempotencia |
| Componentes | Vitest + Vue Test Utils | Formularios y dashboard (opcional) |
| E2E | Playwright (opcional, no MVP) | Flujo completo |

Reglas:

- Cada `AC-*` crítico tiene al menos una prueba automatizada.
- El dominio puro apunta a cobertura de ramas cercana al 100%.
- Las pruebas de API usan una base temporal por suite y la eliminan al terminar.
- Los casos de dinero usan centavos enteros, nunca comparaciones flotantes.
- No se considera terminada una tarea con pruebas rojas.

## 11. Rendimiento y operación

- Respuestas locales esperadas < 300 ms para un usuario con pocos miles de
  movimientos.
- Índices por `(user_id, year_month)` y `(user_id, category_id, year_month)`.
- SQLite en un solo archivo `data/finanzas.db`, fuera de Git.
- Copia de seguridad: checkpoint WAL y copia del archivo antes de migrar.
- Despliegue de un solo proceso Node; sin escalado horizontal en el MVP.
- Variables de entorno documentadas por nombre, nunca con valores:
  `NUXT_JWT_SECRET`, `DATABASE_PATH`, `NODE_ENV`.

## 12. Riesgos técnicos y mitigaciones

| Riesgo | Mitigación |
| --- | --- |
| Cierres concurrentes duplicados | `BEGIN IMMEDIATE`, unique `(user_id, year_month)`, idempotencia |
| Cálculos inconsistentes entre cliente y servidor | Servidor autoritativo; dominio puro probado |
| Reapertura deja saldos obsoletos | Cascada provisional y recálculo al cerrar |
| Pérdida de datos SQLite | Copia antes de migrar; WAL; base fuera de Git |
| Compilación nativa de better-sqlite3 en Windows | Usar una versión de Node con binario precompilado; si falla, instalar toolchain C++ o evaluar `node:sqlite` con aprobación |
| JWT robado | Cookie `HttpOnly`, `Secure`, `SameSite=Lax`, vigencia corta |
| Crecimiento de deuda sin control | Dashboard por categoría; sin intereses; spec clara |
| Ambigüedad de zona horaria | `America/Panama` fija en servidor y pruebas |
| Scope creep | Extras bloqueados por `AGENTS.md` y specs |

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
| ADR-09 | Reapertura con cascada provisional de cierres posteriores. | Consistencia sin reabrir manualmente toda la cadena. |
| ADR-10 | Cierre automático bajo demanda, sin cron. | Funciona en un solo proceso; depende del primer acceso. |
| ADR-11 | Arrastre desde el último mes relevante anterior (cierre o saldo vivo), no estrictamente el mes previo. | Permite meses vacíos y meses reabiertos sin cierres artificiales. |
| ADR-12 | Cambio de porcentajes recalcula todos los meses abiertos. | Consistencia con la decisión del usuario; aislado de cerrados. |

## 14. Trazabilidad con el diagrama original

| Elemento original | Implementación |
| --- | --- |
| Login / Registro / Perfil | `/api/auth/*`, cookie JWT |
| Configuración de porcentajes | `/api/categories`, validación exacta 100% |
| Registro de ingresos | `/api/incomes`, reparto automático |
| Registro de gastos | `/api/expenses`, descuento por categoría |
| Dashboard / Resumen | `/api/dashboard`, asignado/gastado/disponible/deuda |
| Cierre de mes y deuda | `/api/months/*`, saldo firmado y cascada |
| Usuarios, categorías, ingresos, gastos | Tablas SQLite |
| Deudas / cierres_mes | `month_closures` + `month_category_balances` |
| Agentes de IA | `.opencode/agents/`, flujo de `AGENTS.md` |
| Integraciones opcionales | Fuera del MVP |

## 15. Preguntas abiertas

Ninguna bloqueante. Las decisiones menores (valores iniciales, límites de texto,
política de contraseña) están marcadas como supuestos en `specs/outcome.md` y
pueden ajustarse sin cambiar la arquitectura.
