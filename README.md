# Finanzas Personales por Categorías

Aplicación web para repartir cada ingreso entre tres categorías, controlar
gastos por categoría y arrastrar el sobrante o la deuda de cada categoría mes a
mes sin mezclarla con las demás.

> **Estado:** MVP implementado con autenticación, categorías, ingresos, gastos,
> cierres manuales, dashboard y servidor MCP local de solo lectura.

## El problema

Quien recibe un salario gasta sin un límite claro por tipo de gasto. Cuando se
excede, no sabe cuánto debe, en qué categoría se originó la deuda ni cómo afecta
a las otras categorías. Las hojas de cálculo mezclan los saldos y ocultan el
arrastre.

La app responde en todo momento:

- ¿Cuánto tengo asignado en cada categoría?
- ¿Cuánto he gastado y cuánto me queda disponible?
- ¿Cuánto debo en cada categoría y cuánto se descuenta el próximo mes?
- ¿Cómo voy este mes y qué categoría debería ajustar?

La última pregunta la responde un asistente de IA de solo lectura.

## Alcance del MVP

| Incluido | Fuera del MVP |
| --- | --- |
| Registro, login, logout y sesión con cookie `HttpOnly` | Recuperación de contraseña y verificación de correo |
| 3 categorías fijas con nombres editables | Agregar o eliminar categorías |
| Porcentajes propios con suma exacta 100% | Múltiples monedas |
| Ingresos con reparto automático | Importación bancaria |
| Gastos por categoría con sobregiro permitido | Alertas y notificaciones |
| Cierre manual, con confirmación y orden cronológico | Cierre automático |
| Mes cerrado inmutable | Reapertura y recálculo en cascada |
| Arrastre de sobrante y deuda por categoría | Reportes, gráficos y metas |
| Dashboard de asignado, gastado, disponible y deuda | Exportación PDF/Excel |
| Asistente de IA local de solo lectura | Escritura o acciones financieras por IA |
| CI con lint, typecheck y pruebas | Rate limit de login |

La reapertura, la cascada, los cierres provisionales, el cierre automático, el
arrastre desde un mes abierto, `month_events` y el rate limit son **Versión 2**.
Requieren issue, migración y pruebas propias.

## Stack

- **Nuxt 4.x + TypeScript** (cliente y servidor Nitro)
- **Vue 3.5 + Nuxt UI 4.x + Tailwind 4.x**
- **API REST** en `server/api` con validación **Zod**
- **SQLite** con **Drizzle ORM** y **better-sqlite3**
- **JWT HS256** en cookie `HttpOnly` (`jose`) y **bcrypt** para contraseñas
- **MCP local** de solo lectura para el asistente de IA
- **Vitest** + `@nuxt/test-utils` para pruebas
- **ESLint** + `nuxt typecheck` para calidad
- **GitHub Actions** para CI

Moneda **USD**, locale `es-PA`. Zona de negocio **America/Panama**.

## Arquitectura

```mermaid
flowchart LR
  U[Usuario] --> C[Nuxt + Nuxt UI]
  C -->|REST /api| B[Nitro]
  B --> D[(SQLite + Drizzle)]
  B --> S[Dominio: reparto, saldos, deuda]
  M[Servidor MCP local] -->|readonly| D
  A[Cliente de IA + skill] -->|stdio| M
```

El diagrama original está en `specs/architecture-original.png` y la explicación
completa en `specs/architecture.md`.

## Documentación

| Documento | Contenido |
| --- | --- |
| [`specs/outcome.md`](specs/outcome.md) | Problema, alcance, historias y decisiones de producto |
| [`specs/business-rules.md`](specs/business-rules.md) | Reglas `BR-*`, fórmulas, ejemplos y casos límite |
| [`specs/acceptance-criteria.md`](specs/acceptance-criteria.md) | Criterios `AC-*` verificables |
| [`specs/architecture.md`](specs/architecture.md) | Capas, stack, flujos, seguridad y ADR |
| [`specs/api.md`](specs/api.md) | Contrato REST, MCP, validaciones y errores |
| [`specs/data-model.md`](specs/data-model.md) | ERD, tablas, constraints, índices y migraciones |
| [`specs/ai-log.md`](specs/ai-log.md) | Registro append-only de tareas de agentes |
| [`AGENTS.md`](AGENTS.md) | Gobernanza y flujo de trabajo |
| [`CHANGELOG.md`](CHANGELOG.md) | Cambios del proyecto |

## Reglas clave

- Exactamente **3 categorías**; nombres editables, sin agregar ni eliminar.
- Porcentajes **0–100%**, máximo 2 decimales, suma **exactamente 100%**.
- Cambiar porcentajes solo afecta **ingresos nuevos**; los existentes conservan
  sus asignaciones guardadas.
- Cada ingreso se reparte por **mayor residuo**; la suma de asignaciones es
  exacta al centavo.
- El gasto descuenta solo de su categoría y **puede sobregirarse**.
- Al cerrar: `disponible = arrastre + asignado - gastado`.
  - Positivo: se arrastra como disponible.
  - Negativo: deuda de esa categoría, sin afectar a las demás.
- El cierre es **manual**, con `confirm: true` y en orden cronológico.
- Un mes cerrado es **inmutable** en el MVP.
- La deuda se descuenta del disponible del mes siguiente hasta pagarse.

## Flujo de trabajo

Toda tarea no trivial sigue:

```
issue -> rama -> commits -> pull request -> revisión -> merge
```

- Issues con `gh issue create`; ramas desde `develop` con
  `tipo/N-slug`; PR con `gh pr create --base develop`.
- Conventional Commits en español; un commit por cambio lógico.
- Commits del agente con autor propio:
  `Finanzas Agent <agent@finanzas.local>`.
- Revisión obligatoria del subagente `revisor`.
- El agente puede fusionar a `develop` si CI está verde y no hay bloqueantes.
- Merge commit, sin squash. `main` solo la fusiona el usuario.
- GitHub Actions ejecuta lint, typecheck y pruebas en cada PR.
- Cada tarea se registra en `specs/ai-log.md`.

Detalle completo en [`AGENTS.md`](AGENTS.md).

## Subagentes

| Agente | Rol |
| --- | --- |
| `requisitos` | Alcance, reglas `BR-*`, criterios `AC-*` |
| `diseno` | Arquitectura, API, modelo de datos, ADR |
| `codigo` | Implementación Nuxt, dominio, persistencia, UI y MCP |
| `pruebas` | Pruebas unitarias, integración y regresión |
| `revisor` | Revisión de PR contra specs y seguridad |
| `documentacion` | README, CHANGELOG, guías, `ai-log` y skill de IA |

Viven en `.opencode/agents/` y requieren reiniciar opencode para cargarse.

## Estructura actual

```
.
├── .github/
│   └── workflows/
│       └── ci.yml
├── .opencode/
│   ├── agents/
│   └── skills/
│       └── analisis-financiero/
│           └── SKILL.md
├── specs/
│   ├── architecture-original.png
│   ├── architecture.md
│   ├── business-rules.md
│   ├── acceptance-criteria.md
│   ├── api.md
│   ├── data-model.md
│   ├── outcome.md
│   └── ai-log.md
├── AGENTS.md
├── README.md
└── CHANGELOG.md
```

## Puesta en marcha

Requisitos: Node.js 22.22.3 o superior y npm.

```bash
npm install
npm run db:migrate
npm run dev        # http://localhost:3000
```

Antes de iniciar, crea `.env` desde `.env.example` y configura `NUXT_JWT_SECRET`
con al menos 32 bytes. No commitees `.env` ni pongas el secreto en el README.

```powershell
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Copia la salida a `NUXT_JWT_SECRET=` dentro de `.env`, reinicia el servidor y luego
vuelve a registrar el usuario. SQLite usa `DATABASE_PATH` o `data/finanzas.db` por defecto.

Comandos de calidad:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

## Variables de entorno previstas

Se documentan por nombre, nunca con valores:

- `NUXT_JWT_SECRET`: secreto de firma JWT, mínimo 32 bytes.
- `DATABASE_PATH`: ruta del archivo SQLite; por defecto `data/finanzas.db`.
- `NODE_ENV`: `development` o `production`.
- `FINANZAS_USER_ID`: UUID del usuario que consume el servidor MCP local.

## Flujo de demostración

1. Ejecuta `npm run db:migrate`.
2. Inicia `npm run dev` y abre `http://localhost:3000`.
3. Regístrate con datos ficticios.
4. Confirma las categorías iniciales `50/30/20`.
5. Registra en enero de 2020 un ingreso de `300000` centavos (`USD 3,000.00`) con fecha `2020-01-15`.
6. Registra un gasto de `160000` centavos en la categoría 1 con fecha `2020-01-20`.
7. Abre el dashboard de `2020-01` y verifica disponibles `-10000 / 90000 / 60000` centavos.
8. Cierra `2020-01` con confirmación y registra el ingreso de febrero `2020-02-01`; consulta `2020-02`.

## Servidor MCP local

Ejecuta:

```bash
FINANZAS_USER_ID=<uuid-existente> npm run mcp
```

PowerShell:

```powershell
$env:FINANZAS_USER_ID="<uuid-existente>"
npm run mcp
```

El proceso usa transporte `stdio`, abre SQLite con `DATABASE_PATH` y expone una única herramienta:

- `get_month_summary({ month?: "YYYY-MM" })`

La herramienta es de solo lectura, usa el mismo servicio que el dashboard y falla cerrado sin un UUID válido.

## Versión 2

No forma parte del MVP: reapertura, cascada de recálculo, cierres provisionales, cierre automático, arrastre desde mes abierto, `month_events` y rate limit.

## Decisiones destacadas

- Sobregiro permitido, no bloqueado.
- Sobrante y deuda se arrastran con un saldo firmado por categoría.
- Cambiar porcentajes no reescribe ingresos existentes.
- Cierre manual con confirmación y orden cronológico; sin reapertura en el MVP.
- IA local de solo lectura; no puede modificar datos.
- Dinero en centavos y porcentajes en puntos base.
- Repositorio público sin secretos ni datos personales.

El registro completo está en [`specs/outcome.md`](specs/outcome.md) y
[`specs/ai-log.md`](specs/ai-log.md).

## Licencia

Por definir.
