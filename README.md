# Finanzas Personales por Categorías

Aplicación web para repartir cada ingreso entre tres categorías, controlar
gastos por categoría y arrastrar el sobrante o la deuda de cada categoría mes a
mes sin mezclarla con las demás.

> **Estado:** fase 0, especificación y gobernanza. Todavía no existe código de
> aplicación, `package.json` ni base de datos. Los comandos de instalación y
> ejecución estarán disponibles en la fase 1.

## El problema

Quien recibe un salario gasta sin un límite claro por tipo de gasto. Cuando se
excede, no sabe cuánto debe, en qué categoría se originó la deuda ni cómo afecta
a las otras categorías. Las hojas de cálculo mezclan los saldos y ocultan el
arrastre.

La app responde en todo momento:

- ¿Cuánto tengo asignado en cada categoría?
- ¿Cuánto he gastado y cuánto me queda disponible?
- ¿Cuánto debo en cada categoría y cuánto se descuenta el próximo mes?

## Alcance del MVP

| Incluido | Fuera del MVP |
| --- | --- |
| Registro, login, logout y sesión con cookie `HttpOnly` | Recuperación de contraseña y verificación de correo |
| 3 categorías fijas con nombres editables | Agregar o eliminar categorías |
| Porcentajes propios con suma exacta 100% | Múltiples monedas |
| Ingresos con reparto automático | Importación bancaria |
| Gastos por categoría con sobregiro permitido | Alertas y notificaciones |
| Cierre manual y automático del mes | Historial avanzado |
| Arrastre de sobrante y deuda por categoría | Reportes, gráficos y metas |
| Dashboard de asignado, gastado, disponible y deuda | Exportación PDF/Excel |
| Reapertura con recálculo en cascada | Integraciones externas |

## Stack

- **Nuxt 4.x + TypeScript** (cliente y servidor Nitro)
- **Vue 3.5 + Nuxt UI 4.x + Tailwind 4.x**
- **API REST** en `server/api` con validación **Zod**
- **SQLite** con **Drizzle ORM** y **better-sqlite3**
- **JWT HS256** en cookie `HttpOnly` (`jose`) y **bcrypt** para contraseñas
- **Vitest** + `@nuxt/test-utils` para pruebas
- **ESLint** + `nuxt typecheck` para calidad

Moneda **USD**, locale `es-PA`. Zona de negocio **America/Panama**.

## Arquitectura

```mermaid
flowchart LR
  U[Usuario] --> C[Nuxt + Nuxt UI]
  C -->|REST /api| B[Nitro]
  B --> D[(SQLite + Drizzle)]
  B --> S[Dominio: reparto, saldos, deuda]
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
| [`specs/api.md`](specs/api.md) | Contrato REST, validaciones y errores |
| [`specs/data-model.md`](specs/data-model.md) | ERD, tablas, constraints, índices y migraciones |
| [`specs/ai-log.md`](specs/ai-log.md) | Registro append-only de tareas de agentes |
| [`AGENTS.md`](AGENTS.md) | Gobernanza y flujo de trabajo |
| [`CHANGELOG.md`](CHANGELOG.md) | Cambios del proyecto |

## Reglas clave

- Exactamente **3 categorías**; nombres editables, sin agregar ni eliminar.
- Porcentajes **0–100%**, máximo 2 decimales, suma **exactamente 100%**.
- Cada ingreso se reparte por **mayor residuo**; la suma de asignaciones es
  exacta al centavo.
- El gasto descuenta solo de su categoría y **puede sobregirarse**.
- Al cerrar: `disponible = arrastre + asignado - gastado`.
  - Positivo: se arrastra como disponible.
  - Negativo: deuda de esa categoría, sin afectar a las demás.
- La deuda se descuenta del disponible del mes siguiente hasta pagarse.
- Reabrir un mes recalcula automáticamente los cierres posteriores, que quedan
  provisionales hasta volver a cerrar.

## Flujo de trabajo

Toda tarea no trivial sigue:

```
issue -> rama -> commits -> pull request -> revisión -> merge
```

- Issues con `gh issue create`, ramas `tipo/N-slug` y PR con `gh pr create`.
- Conventional Commits en español; un commit por cambio lógico.
- Commits del agente con autor propio:
  `Finanzas Agent <agent@finanzas.local>`.
- Revisión obligatoria del subagente `revisor`; sin auto-merge.
- Squash merge y eliminación de la rama.
- Cada tarea se registra en `specs/ai-log.md`.

Detalle completo en [`AGENTS.md`](AGENTS.md).

## Subagentes

| Agente | Rol |
| --- | --- |
| `requisitos` | Alcance, reglas `BR-*`, criterios `AC-*` |
| `diseno` | Arquitectura, API, modelo de datos, ADR |
| `codigo` | Implementación Nuxt, dominio, persistencia y UI |
| `pruebas` | Pruebas unitarias, integración y regresión |
| `revisor` | Revisión de PR contra specs y seguridad |
| `documentacion` | README, CHANGELOG, guías y `ai-log` |

Viven en `.opencode/agents/` y requieren reiniciar opencode para cargarse.

## Estructura actual

```
.
├── .opencode/
│   └── agents/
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

## Puesta en marcha (planificada)

Cuando exista el proyecto Nuxt:

```bash
npm install
npm run dev        # http://localhost:3000
npm run test
npm run lint
npm run typecheck
```

Estos comandos **no están disponibles todavía**. No se inventan scripts: se
definirán en `package.json` durante la fase 1.

## Variables de entorno previstas

Se documentan por nombre, nunca con valores:

- `NUXT_JWT_SECRET`: secreto de firma JWT, mínimo 32 bytes.
- `DATABASE_PATH`: ruta del archivo SQLite; por defecto `data/finanzas.db`.
- `NODE_ENV`: `development` o `production`.

## Decisiones destacadas

- Sobregiro permitido, no bloqueado.
- Sobrante y deuda se arrastran con un saldo firmado por categoría.
- Porcentajes editables; recalcular meses abiertos, nunca cerrados.
- Reapertura con cascada provisional.
- Cierre manual con confirmación y automático al acceder a un mes nuevo.
- Dinero en centavos y porcentajes en puntos base.

El registro completo está en [`specs/outcome.md`](specs/outcome.md) y
[`specs/ai-log.md`](specs/ai-log.md).

## Licencia

Por definir.
