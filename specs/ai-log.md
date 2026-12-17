# Registro de tareas de agentes (ai-log)

Este archivo es **append-only**. Cada tarea de un agente agrega una entrada
`AI-###`; no se borran ni se reescriben entradas anteriores. No incluir secretos,
tokens, contraseñas ni datos personales.

## Formato de entrada

```markdown
## AI-### — Título breve

| Campo | Valor |
| --- | --- |
| Fecha | YYYY-MM-DD |
| Issue | #N o `bootstrap` |
| Agente | requisitos / diseno / codigo / pruebas / revisor / documentacion |
| Rama | `tipo/N-slug` |
| Commits | hashes o `pendiente` |
| Estado | en progreso / bloqueado / terminado |

### Tarea
### Archivos
### Decisiones
### Pruebas
### Riesgos y pendientes
```

---

## AI-001 — Bootstrap de especificación, agentes y gobernanza

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-15 |
| Issue | `bootstrap` (no existe remoto ni issues todavía) |
| Agente | Orquestador principal con decisiones del usuario |
| Rama | `master` local, sin commits (renombrar a `main` antes del primer commit) |
| Commits | Ninguno, por decisión del usuario |
| Estado | Terminado (solo archivos; commit y remoto pendientes) |

### Tarea

Crear la fase 0 del proyecto: subagentes de opencode, gobernanza, specs de
producto/arquitectura/API/datos/criterios y documentación base. No se escribió
código de aplicación.

### Archivos

- `.opencode/agents/requisitos.md`
- `.opencode/agents/diseno.md`
- `.opencode/agents/codigo.md`
- `.opencode/agents/pruebas.md`
- `.opencode/agents/revisor.md`
- `.opencode/agents/documentacion.md`
- `AGENTS.md`
- `specs/outcome.md`
- `specs/architecture.md`
- `specs/business-rules.md`
- `specs/api.md`
- `specs/data-model.md`
- `specs/acceptance-criteria.md`
- `specs/ai-log.md`
- `README.md`
- `CHANGELOG.md`

Se conservó `specs/architecture-original.png` sin modificaciones.

### Decisiones

- D-01: sobregiro permitido; el exceso se vuelve deuda al cerrar.
- D-02: el sobrante se arrastra como disponible de la misma categoría.
- D-03: la deuda arrastrada descuenta del disponible del mes siguiente.
- D-04: porcentajes editables; al guardar se recalculan los ingresos de los
  meses abiertos, no los cerrados.
- D-05: reapertura de un mes con recálculo automático y provisional de los
  cierres posteriores.
- D-06: exactamente 3 categorías fijas con nombres editables.
- D-07: cierre manual con confirmación y automático al acceder a un mes nuevo.
- D-08: email + contraseña, JWT en cookie `HttpOnly`, multiusuario aislado.
- D-09: USD con locale `es-PA`.
- D-10: reparto por mayor residuo con desempate por posición.
- D-11: Drizzle ORM + better-sqlite3.
- D-12: Nuxt UI + Tailwind.
- D-13: repositorio privado `proyecto-finanzas` en GitHub, creado con `gh` al
  primer commit.
- D-14: commits del agente con autor `Finanzas Agent <agent@finanzas.local>`.
- D-15: esta tarea no crea commits ni remoto.

Decisiones menores registradas como supuestos en `specs/outcome.md`: valores
iniciales 50/30/20, contraseña de 8 a 72 bytes UTF-8, sin fechas futuras, sin
recuperación de contraseña.

Aclaraciones de consistencia: el arrastre usa el último mes relevante anterior
(cierre o saldo vivo), un mes abierto intermedio no se salta (AC-DASH-06), y no
se puede cerrar un mes posterior mientras un mes anterior reabierto siga abierto
(AC-REA-07).

### Pruebas

- No hay código ejecutable ni suite de pruebas todavía.
- Verificación documental: revisión de consistencia entre reglas, criterios,
  API, modelo y arquitectura; enlaces internos y frontmatter de agentes.

### Riesgos y pendientes

- Renombrar la rama local `master` a `main` antes del primer commit.
- Crear el repositorio remoto privado y el primer commit en una tarea posterior.
- Reiniciar opencode para que cargue los subagentes nuevos.
- Confirmar con el usuario los supuestos menores si cambia el alcance.
- Implementar `package.json` y los scripts de calidad antes de exigir
  `npm run lint`, `npm run typecheck` y `npm run test`.

---

## AI-002 — Commit inicial y repositorio remoto

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-15 |
| Issue | `bootstrap` (primer commit sin issues) |
| Agente | Orquestador principal, a pedido del usuario |
| Rama | `main` (renombrada desde `master`) |
| Commits | `b6f44bc` (commit inicial) |
| Estado | Terminado |

### Tarea

Renombrar la rama local a `main`, agregar `.gitignore`, crear el commit inicial
con la identidad Git del usuario, crear el repositorio privado
`proyecto-finanzas` en GitHub y publicar `main`.

### Archivos

- `.gitignore`
- `specs/ai-log.md`
- Todo el contenido de la fase 0 ya registrado en AI-001.

### Decisiones

- El commit y el push usan la identidad Git configurada por el usuario, sin
  autor de agente.
- El repositorio se creó privado en la cuenta autenticada de `gh`, con `main`
  como rama por defecto.
- `.gitignore` excluye dependencias, artefactos de Nuxt, variables de entorno,
  SQLite local, cobertura, logs y archivos de editor.

### Pruebas

- `git status` limpio y `main` siguiendo a `origin/main`.
- `git log` muestra el commit inicial con autoría del usuario.
- `gh repo view` confirma visibilidad privada y rama por defecto `main`.
- Búsqueda de patrones de secretos en los archivos versionados sin hallazgos.

### Riesgos y pendientes

- Configurar CI, `package.json` y scripts de calidad en la fase 1.
- Evaluar protección de rama y revisión obligatoria en GitHub.
- No hay issue de GitHub porque esta tarea es el bootstrap del repositorio.

---

## AI-003 — Ajuste de alcance: MVP, Versión 2, IA, CI y flujo Git

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-15 |
| Issue | #1 (docs) y #2 (IA) |
| Agente | Orquestador principal con decisiones del usuario |
| Rama | `main`; pendiente crear `docs/1-ajuste-specs` |
| Commits | `pendiente` |
| Estado | En progreso |

### Tarea

Corregir las specs y la gobernanza antes de programar: mover reapertura,
cascada, cierres provisionales, cierre automático, `month_events` y rate limit a
Versión 2; dejar el MVP con cierre manual, confirmación y orden cronológico;
hacer que los porcentajes solo afecten ingresos nuevos; especificar la IA de
solo lectura; agregar CI; cambiar el flujo Git a `develop`; documentar el repo
público y registrar contradicciones.

### Archivos

- `specs/business-rules.md` (v1.1)
- `specs/data-model.md` (v1.1)
- `specs/api.md` (v1.1)
- `specs/architecture.md` (v1.1)
- `specs/outcome.md` (v1.1)
- `specs/acceptance-criteria.md` (v1.1)
- `AGENTS.md`
- `README.md`
- `CHANGELOG.md`
- `.opencode/agents/*.md` (los seis)
- `.opencode/skills/analisis-financiero/SKILL.md`
- `.github/workflows/ci.yml`
- `specs/ai-log.md` (esta entrada)

### Decisiones

- El MVP cierra siempre manualmente con `confirm: true`, en orden cronológico y
  sin reapertura; el mes cerrado es inmutable.
- Antes de dashboard o cierre, un mes anterior con movimientos sin cierre
  bloquea con `409 MONTH_STATE_CONFLICT`.
- El arrastre del MVP viene del último cierre anterior; no se usa saldo en vivo
  de un mes abierto.
- Cambiar porcentajes no recalcula ingresos existentes; solo afecta ingresos
  nuevos. Editar el monto de un ingreso usa sus porcentajes guardados.
- La IA usa un MCP local `stdio`, SQLite `readonly`, usuario por
  `FINANZAS_USER_ID` y solo `get_month_summary`.
- CI ejecuta lint, typecheck y pruebas en cada PR; sin `package.json` informa y
  no ejecuta la calidad.
- Las ramas salen de `develop`, los PR van a `develop`, el merge es merge commit
  y `main` solo la fusiona el usuario.
- El repositorio debe ser público; se prohíben secretos y datos personales.

### Pruebas

- Todavía no hay código ejecutable ni suite de pruebas.
- `git diff --check`: sin errores de espacios.
- 75 encabezados `AC-*` y 63 encabezados `BR-*`, sin IDs duplicados.
- Todos los enlaces relativos Markdown a `.md`/`.png` resuelven.
- Revisión manual de consistencia entre reglas, criterios, API, modelo,
  arquitectura, README, agentes, skill y CI.

### Riesgos y pendientes

- **Contradicción de visibilidad:** el repositorio se creó privado (`AI-002`) y
  el usuario ahora exige repo público. Falta cambiar la visibilidad.
- **Dato personal en historial:** los commits iniciales usan el correo del
  usuario. Un repo público lo expondría; falta decidir si se reescribe la
  historia o se acepta.
- **Rama ausente:** `develop` todavía no existe; hay que crearla desde `main`.
- **Trabajo sin rama:** los cambios de esta tarea están en `main` sin commit;
  deben moverse a una rama `docs/1-...` antes de commitear.
- **CI no ejecutable:** sin `package.json`, el workflow solo informa; no puede
  validar lint, tipos ni pruebas.
- **Supuestos nuevos:** el bloqueo por meses anteriores pendientes y el
  transporte `stdio` del MCP son decisiones de diseño que el usuario debe
  confirmar si esperaba otro comportamiento.
- **Auditoría:** al quitar `month_events` del MVP, los cierres no tienen eventos
  de auditoría; la trazabilidad queda en el cierre y los logs.
- **Historial:** `AI-001` (D-04, D-05, D-07, D-13, D-15) y `AI-002` (repo
  privado) quedan supersedidos por esta entrada; no se reescriben.

---

## AI-004 — Publicación del repositorio y creación de develop

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-15 |
| Issue | #1 y #2 |
| Agente | Orquestador principal con decisiones del usuario |
| Rama | `main`; `develop` se crea al final |
| Commits | `a17f3d2`, `4fbf1d2`, `d50bea5` y esta entrada |
| Estado | Terminado |

### Tarea

Cerrar la publicación pendiente de `AI-003`: reescribir la autoría del historial
para eliminar el correo personal, publicar `main` sin exponerlo, cambiar la
visibilidad del repositorio a pública y crear `develop` desde `main`.

### Archivos

- `specs/ai-log.md` (esta entrada)
- `CHANGELOG.md`

### Decisiones

- Los tres commits existentes se reescribieron con autor y committer
  `Finanzas Agent <agent@finanzas.local>` mediante `git filter-branch`.
- Se creó un respaldo temporal fuera del repositorio antes de reescribir.
- El `push` de `main` se hizo con `--force-with-lease` mientras el repositorio
  seguía privado.
- Se eliminaron `refs/original`, se expiró el reflog y se ejecutó `git gc` para
  que el historial local solo conserve la autoría del agente.
- La visibilidad pública se cambió después de verificar que las ramas ya no
  exponían el correo personal.
- `develop` se crea desde `main` al finalizar esta entrada y no tiene commits
  propios.

### Pruebas

- `git log --all` y la API de GitHub muestran solo
  `agent@finanzas.local` como autor y committer.
- `git status` limpio y `main` sincronizado con `origin/main`.
- `gh repo view` confirma visibilidad `PUBLIC` y rama por defecto `main`.
- `develop` se publica desde el mismo commit de `main`; se verifica con
  `gh api repos/ErielTen/proyecto-finanzas/branches`.

### Riesgos y pendientes

- Un `force-push` invalida clones locales anteriores; hay que volver a clonar.
- GitHub puede conservar objetos no alcanzables por un tiempo. No aparecen en
  las ramas, pero una purga total requeriría soporte de GitHub o recrear el
  repositorio.
- El respaldo temporal con el historial anterior debe eliminarse al terminar.
- `AI-003` queda como registro histórico de la tarea; esta entrada la cierra.

---

## AI-005 - Base Nuxt, SQLite/Drizzle y CI ejecutable

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-15 |
| Issue | #3 |
| Agente | `codigo` (orquestador principal) |
| Rama | `chore/3-base-proyecto` |
| Commits | `d434ca3`, `f549b9a` y commit final de revisión |
| Estado | Terminado |

### Tarea

Crear la base ejecutable del proyecto: Nuxt + TypeScript, Nuxt UI + Tailwind,
SQLite con Drizzle, migración inicial del MVP, scripts de calidad, página base,
pruebas de humo y CI capaz de ejecutar lint, typecheck y pruebas.

### Archivos

- `package.json`, `package-lock.json`, `nuxt.config.ts`, `tsconfig.json`
- `eslint.config.mjs`, `vitest.config.ts`, `drizzle.config.ts`, `.env.example`
- `app/app.vue`, `app/error.vue`, `app/layouts/default.vue`,
  `app/pages/index.vue`, `app/assets/css/main.css`
- `server/database/schema.ts`, `server/database/migrate.ts`,
  `server/database/migrations/0000_first_dark_phoenix.sql`
- `server/utils/database.ts`, `server/utils/errors.ts`
- `shared/domain/dates.ts`, `shared/domain/money.ts`
- `tests/unit/database.test.ts`, `tests/unit/money.test.ts`,
  `tests/unit/dates.test.ts`
- `tests/api/errors.test.ts`, `tests/mcp/readonly.test.ts`

### Decisiones

- Nuxt `4.7.1`, Nuxt UI `4.13.2`, Tailwind `4.3.5`, Vue `3.5.47`.
- TypeScript se fijó en `5.9.3`: TypeScript 7.0.2 es incompatible con
  `vue-tsc 3.4.1` y con `@nuxt/eslint` en este entorno.
- Se usa `better-sqlite3 13.2.0` con `foreign_keys=ON`, `journal_mode=WAL` y
  `busy_timeout=5000`.
- El esquema Drizzle replica las siete tablas del MVP, checks, índices y la
  unicidad de nombre de categoría con `COLLATE NOCASE`.
- `postinstall` ejecuta `nuxt prepare` para que ESLint y el typecheck funcionen
  tras `npm ci`.
- Se agregó un override de `tar` a `^8.1.8` para eliminar la vulnerabilidad alta
  transitiva de herramientas de build.
- La app usa `ssr: false` para simplificar la sesión por cookie en el MVP local.

### Correcciones de revisión

- Se corrigió el contrato de errores: `400 BAD_REQUEST`, `401 UNAUTHENTICATED`,
  `401 INVALID_CREDENTIALS`, `422 VALIDATION_ERROR` y `details[].field`.
- Se eliminó el helper `403 FORBIDDEN`; los recursos ajenos responderán `404`.
- Se agregaron `PRAGMA synchronous = NORMAL`, `withTransaction` y
  `withImmediateTransaction`.
- `allocateIncome` valida rango individual de porcentajes y límite de monto.
- Se removió el script `mcp` porque el servidor aún no existe; se restauraron
  `test:api` y `test:mcp` con pruebas de humo reales en sus carpetas.
- Se agregaron pruebas de dinero, fechas, transacciones, `synchronous`,
  contrato de errores HTTP y SQLite de solo lectura.
- Se agregó `FINANZAS_USER_ID` comentado en `.env.example`.

### Pruebas

- `npm run lint`: sin errores.
- `npm run typecheck`: sin errores.
- `npm run test`: 5 archivos, 20 pruebas aprobadas.
- `npm run build`: compilación de producción correcta.
- `npm run db:migrate`: migración aplicada sobre `data/finanzas.db`.

### Riesgos y pendientes

- Quedan 13 vulnerabilidades moderadas transitivas de build (`esbuild` vía
  `drizzle-kit` y `minimatch` vía `nitropack`/`archiver`); no hay vulnerabilidad
  alta tras el override de `tar`. No se fuerza una bajada de versión de Nuxt.
- `README.md` y `AGENTS.md` aún describen la fase 0; se actualizarán en el issue
  de documentación final (#10).
- La CI con Node 22 debe verificarse en el PR de esta rama.

---

## AI-006 - Autenticación con sesión, registro y categorías iniciales

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-15 |
| Issue | #4 |
| Agente | `codigo` (orquestador principal) |
| Rama | `feat/4-auth` |
| Commits | `fd50a20` y esta entrada |
| Estado | Terminado, pendiente de PR y revisión |

### Tarea

Implementar el registro, login, logout y sesión con JWT en cookie `HttpOnly`,
incluyendo el registro atómico de las tres categorías iniciales y las pantallas
de acceso.

### Archivos

- `server/schemas/auth.ts`, `server/services/auth.ts`
- `server/utils/auth.ts`, `server/utils/http.ts`
- `server/api/auth/register.post.ts`, `login.post.ts`, `logout.post.ts`,
  `me.get.ts`
- `app/composables/useAuth.ts`, `app/utils/api-error.ts`,
  `app/middleware/auth.global.ts`
- `app/pages/login.vue`, `app/pages/register.vue`, `app/pages/index.vue`,
  `app/layouts/default.vue`
- `tests/api/auth.test.ts`

### Decisiones

- Sesión con JWT HS256 de 7 días en cookie `finanzas_session`, `HttpOnly`,
  `SameSite=Lax`, `Path=/` y `Secure` en producción.
- Contraseñas con bcrypt costo 12; se valida el máximo de 72 bytes UTF-8 antes
  de hashear.
- El registro se ejecuta en una transacción que crea el usuario y las categorías
  `Necesidades` (5000 bp), `Gustos` (3000 bp) y `Ahorro` (2000 bp).
- `NUXT_JWT_SECRET` debe tener al menos 32 caracteres en producción; en
  desarrollo se usa un secreto local de respaldo.
- El middleware global redirige a `/login` sin sesión y a `/` si un usuario
  autenticado visita login o registro.
- Las rutas de auth no registran contraseñas, tokens ni emails completos.
- El PR supera las ~400 líneas porque incluye backend, UI y pruebas del mismo
  issue; se justifica en el PR.

### Pruebas

- `npm run lint`: sin errores.
- `npm run typecheck`: sin errores.
- `npm run test`: 6 archivos, 27 pruebas aprobadas.
- `npm run test:api`: 2 archivos, 10 pruebas aprobadas.
- `npm run build`: compilación de producción correcta.
- Se cubren registro, email duplicado sin distinguir mayúsculas, validación
  422, hash bcrypt, cookie, login, logout, `me`, credenciales inválidas, token
  manipulado y `415` por tipo de contenido.

### Riesgos y pendientes

- El JWT no se revoca en el servidor al hacer logout; la cookie se elimina y el
  token sigue siendo válido hasta expirar (aceptado en el MVP).
- La sesión se guarda en cookie sin `Secure` en desarrollo local.
- Falta abrir el PR, esperar CI y revisión del subagente `revisor`.

---

## AI-007 - Corrección de revisión del PR de autenticación

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-15 |
| Issue | #4, con aclaración de alcance en #6 y #7 |
| Agente | `codigo` (orquestador principal) con revisión del subagente `revisor` |
| Rama | `feat/4-auth` |
| Commits | `6fddfcd` y esta entrada |
| Estado | Terminado, pendiente de nueva revisión y CI |

### Tarea

Atender los dos hallazgos importantes de la revisión del PR #12 sin ampliar el
alcance funcional del MVP.

### Archivos

- `server/utils/auth.ts`, `.env.example`
- `tests/api/auth.test.ts`, `tests/unit/auth.test.ts`
- `specs/ai-log.md` (esta entrada)

### Decisiones

- Se eliminó el secreto JWT de respaldo versionado. `NUXT_JWT_SECRET` es
  obligatorio y debe tener al menos 32 bytes UTF-8; la autenticación falla
  cerrada si falta o es corto.
- `Secure` se activa por defecto y solo se desactiva cuando `NODE_ENV` es
  `development` o `test`; un servidor compilado sin entorno explícito no emite
  cookies sin `Secure`.
- `.env.example` deja el secreto vacío y documenta cómo generar uno; no se
  commitea ningún valor utilizable.
- `verifySessionToken` resuelve el secreto fuera del `try` para que un error de
  configuración no se oculte como `401`.
- Se agregó una prueba de aislamiento de sesión entre dos usuarios mediante
  `/api/auth/me`; el aislamiento de recursos ajenos con `404` y `AC-VAL-03` se
  verifican en los issues de recursos (#6/#7/#8), porque sus endpoints aún no
  existen. El cuerpo del issue #4 y los alcances de #6/#7 se actualizaron para
  dejar constancia.
- Se amplió la cobertura de contraseña a la frontera exacta de 72 bytes UTF-8,
  email duplicado sin crear otro usuario, JSON malformado (`400 BAD_REQUEST`) y
  token firmado con otro secreto.

### Pruebas

- `npm run lint`: sin errores.
- `npm run typecheck`: sin errores.
- `npm run test`: 7 archivos, 34 pruebas aprobadas.
- `npm run build`: compilación de producción correcta.
- CI del PR #12 pendiente de re-ejecutar sobre el nuevo commit.

### Riesgos y pendientes

- El JWT sigue sin revocación en el servidor al hacer logout; aceptado en el
  MVP.
- Falta actualizar el cuerpo del PR, hacer push del nuevo commit, esperar CI y
  obtener nueva revisión del subagente `revisor`.

---

## AI-008 - Trazabilidad de criterios diferidos y cookie Secure

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-15 |
| Issue | #4, con actualización de #5 y #8 |
| Agente | `codigo` (orquestador principal) con segunda revisión del subagente `revisor` |
| Rama | `feat/4-auth` |
| Commits | `00decc8` y esta entrada |
| Estado | Terminado, pendiente de push, CI y tercera revisión |

### Tarea

Cerrar la trazabilidad incompleta de los criterios diferidos a los issues de
recursos y cubrir explícitamente el flag `Secure` de la cookie.

### Archivos

- `server/utils/auth.ts`, `tests/unit/auth.test.ts`
- `specs/ai-log.md` (esta entrada)
- Cuerpos de issues #4, #5 y #8 en GitHub
- Cuerpo del PR #12 en GitHub

### Decisiones

- `AC-AUTH-03` de sesión queda verificado en #4; el `404` de recursos ajenos se
  distribuye así: #5 ingresos, #6 categorías, #7 gastos, #8 meses y cierres.
- `AC-VAL-03` de UUID mal formado queda en #5 (ingresos) y #7 (gastos), que sí
  reciben UUID; no aplica a #8 porque `:month` es `YYYY-MM`.
- El issue #4, el PR #12 y los issues #5/#6/#7/#8 quedan alineados con esas
  referencias.
- `AI-007` se conserva como registro histórico aunque su estado haya quedado
  desactualizado; esta entrada registra el estado posterior.
- Se exporta `sessionCookieOptions` para probar que `Secure` está activo en
  producción, con `NODE_ENV` ausente o con valores distintos de `development` y
  `test`, y desactivado en desarrollo y pruebas.

### Pruebas

- `npm run lint`: sin errores.
- `npm run typecheck`: sin errores.
- `npm run test`: 7 archivos, 35 pruebas aprobadas.
- `npm run build`: compilación de producción correcta.

### Riesgos y pendientes

- Falta hacer push de los commits nuevos, esperar CI y obtener nueva revisión
  del subagente `revisor` antes del merge.
- El JWT sigue sin revocación en el servidor al hacer logout; aceptado en el
  MVP.

---

## AI-009 - Cierre del PR de autenticación y del issue #4

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-15 |
| Issue | #4 |
| Agente | `codigo` (orquestador principal) con revisión final del subagente `revisor` |
| Rama | `docs/4-cierre-auth` (registro posterior al merge de `feat/4-auth`) |
| Commits | `a0cb143` (merge commit) y esta entrada |
| Estado | Terminado |

### Tarea

Registrar el cierre real del PR #12 y del issue #4 tras la revisión final y el
merge a `develop`.

### Archivos

- `specs/ai-log.md` (esta entrada)

### Decisiones

- El subagente `revisor` emitió veredicto final `APROBADO` sin bloqueantes ni
  importantes pendientes sobre el head `debd3bb`.
- El PR #12 se fusionó con merge commit `a0cb143`; la rama `feat/4-auth` se
  eliminó en remoto.
- GitHub no cerró automáticamente el issue #4 al fusionar; se cerró manualmente
  tras verificar el merge y el CI de `develop`, dejando constancia de que el
  aislamiento de recursos ajenos queda en #5/#6/#7/#8 y `AC-VAL-03` en #5/#7.
- Se conservan sin reescribir `AI-006`, `AI-007` y `AI-008` como historial.

### Pruebas

- CI de `develop` tras el merge: run `49579924160` en verde (`Comprobar
  proyecto` y `Lint, tipos y pruebas`).
- Última ejecución local en la rama: lint, typecheck, build y 35 pruebas en 7
  archivos, todas aprobadas.

### Riesgos y pendientes

- El JWT sigue sin revocación en el servidor al hacer logout; aceptado en el
  MVP.
- La CI muestra una advertencia de deprecación de Node 20 en
  `actions/checkout@v4` y `actions/setup-node@v4`; no afecta el resultado, pero
  conviene actualizar las actions en una tarea de mantenimiento.
- Siguiente tarea funcional: issue #6 (categorías y porcentajes), luego #5
  (ingresos), #7 (gastos), #8 (cierre), #9 (dashboard), #2 (MCP) y #10
  (documentación/demo).

---

## AI-010 - Categorías y porcentajes editables

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-15 |
| Issue | #6 |
| Agente | `codigo` (orquestador principal) |
| Rama | `feat/6-categorias` |
| Commits | `e17534c` y esta entrada |
| Estado | Terminado, pendiente de PR y revisión |

### Tarea

Implementar `GET /api/categories` y `PUT /api/categories` con validación de
exactamente tres categorías propias, nombres únicos de 1 a 40 caracteres,
porcentajes entre 0 y 10000 bp, suma exacta de 10000 bp, actualización atómica y
pantalla de configuración con indicador de suma.

### Archivos

- `server/schemas/categories.ts`, `server/services/categories.ts`
- `server/api/categories.get.ts`, `server/api/categories.put.ts`
- `app/pages/categories.vue`, `app/layouts/default.vue`
- `tests/api/categories.test.ts`

### Decisiones

- El esquema Zod valida estructura, UUID de IDs, 3 elementos, IDs no repetidos,
  nombres recortados de 1 a 40 y rango de puntos base; los errores de forma son
  `422 VALIDATION_ERROR`.
- La suma distinta de 10000 bp responde `422 PERCENTAGES_SUM_INVALID`; nombres
  duplicados sin distinguir mayúsculas responden `409
  CATEGORY_NAME_ALREADY_EXISTS`; un ID ajeno responde `404 NOT_FOUND`.
- La actualización se ejecuta en `withImmediateTransaction` y no toca ingresos,
  asignaciones ni saldos de cierres.
- La UI convierte porcentajes con enteros (sin flotantes), bloquea el guardado
  si la suma no es exactamente 100.00% o los nombres no son válidos y muestra
  el total en tiempo real.
- El issue #6 se actualizó para dejar explícito que la creación de ingresos
  nuevos con los porcentajes vigentes se verifica en #5; aquí se verifica la
  inmutabilidad de datos existentes y el reparto de dominio con los porcentajes
  nuevos.

### Pruebas

- `npm run lint`: sin errores.
- `npm run typecheck`: sin errores.
- `npm run test`: 8 archivos, 43 pruebas aprobadas.
- `npm run build`: compilación de producción correcta.
- Cobertura: GET ordenado, 401 sin sesión, 2/4 categorías, IDs repetidos, suma
  9999/10001, negativos, valor >10000, nombres duplicados con mayúsculas y
  espacios, ID ajeno sin escritura, actualización válida con nombres recortados,
  asignaciones y saldos cerrados intactos, y `allocateIncome` con los nuevos
  porcentajes.
- El PR supera ~400 líneas porque incluye backend, UI y pruebas del mismo corte
  vertical; se justifica en el PR.

### Riesgos y pendientes

- La creación de ingresos nuevos y su reparto por API quedan en #5; ya se probó
  el dominio `allocateIncome` con los porcentajes nuevos.
- Falta abrir el PR, esperar CI y revisión del subagente `revisor`.

---

## AI-011 - Configuración de permisos de opencode

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-15 |
| Issue | Sin issue: solicitud directa del usuario |
| Agente | `codigo` (orquestador principal) |
| Rama | `feat/6-categorias` |
| Commits | `e565a90` y esta entrada |
| Estado | Terminado |

### Tarea

Crear `opencode.jsonc` en la raíz con la política de permisos de shell solicitada
por el usuario y publicarla en un commit.

### Archivos

- `opencode.jsonc`
- `specs/ai-log.md` (esta entrada)

### Decisiones

- Se permite cualquier comando de shell.
- Se deniegan explícitamente `git push --force *` y `git push -f *`.
- El archivo se agrega tal como lo pidió el usuario, sin otros cambios de
  configuración.
- El commit viaja en la rama `feat/6-categorias` porque el usuario lo solicitó
  antes de continuar esa tarea; se documenta en el PR #14 para que la revisión
  no lo trate como un cambio funcional oculto.

### Pruebas

- No aplica: cambio de configuración sin código ejecutable.
- Se verificó que el archivo JSONC se creó en la raíz y que el commit se publicó
  en `origin/feat/6-categorias`.

### Riesgos y pendientes

- El commit de configuración queda incluido en el PR #14 aunque no pertenece al
  alcance funcional de categorías; se justifica por la solicitud directa del
  usuario.
- La política de permisos debe revisarse si cambia el flujo de Git del proyecto.

---

## AI-012 - opencode.jsonc pasa a configuración local ignorada

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | Sin issue: solicitud directa del usuario |
| Agente | `codigo` (orquestador principal) |
| Rama | `feat/6-categorias` |
| Commits | `3bac53b` y esta entrada |
| Estado | Terminado |

### Tarea

Dejar de rastrear `opencode.jsonc` y agregarlo a `.gitignore`, conservando el
archivo solo en el entorno local.

### Archivos

- `.gitignore`
- `opencode.jsonc` (eliminado del índice, conservado localmente)
- `specs/ai-log.md` (esta entrada)

### Decisiones

- Se ejecutó `git rm --cached opencode.jsonc`; el archivo local no se borra.
- `.gitignore` incluye `opencode.jsonc` para que no vuelva a rastrearse.
- Se conserva el commit anterior en la historia; el árbol final del PR ya no
  incluye el archivo.

### Pruebas

- `git check-ignore -v opencode.jsonc` confirma la regla de `.gitignore`.
- `Test-Path opencode.jsonc` confirma que el archivo local sigue existiendo.
- No aplica ejecutar lint, typecheck o pruebas por ser un cambio de ignore.

### Riesgos y pendientes

- El archivo aparece como alta y baja dentro del PR #14; la revisión debe
  evaluar el árbol final, no los commits intermedios.
- Si se necesita compartir una configuración de opencode, deberá crearse un
  archivo de ejemplo sin datos locales.

---

## AI-013 - Correcciones de revisión de categorías

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #6 |
| Agente | `codigo` (orquestador principal) |
| Rama | `feat/6-categorias` |
| Commits | `70e4873` y esta entrada |
| Estado | Terminado, pendiente de re-revisión |

### Tarea

Atender los hallazgos de la revisión del PR #14: el bloqueante `B-01` al
intercambiar nombres de categorías y la decisión de contrato `I-01` para UUID
mal formado en el cuerpo.

### Archivos

- `server/services/categories.ts`
- `server/schemas/categories.ts`
- `tests/api/categories.test.ts`

### Decisiones

- `B-01`: la actualización dentro de la transacción escribe primero nombres
  temporales únicos de 38 caracteres y luego los nombres finales, para no chocar
  con `categories_user_name_unique` al transferir o rotar nombres.
- `I-01`: un UUID mal formado enviado como `id` en el cuerpo responde `400
  BAD_REQUEST`, alineado con `BR-VAL-03` y la tabla general de errores de
  `specs/api.md`; un valor ausente o de otro tipo sigue siendo `422
  VALIDATION_ERROR` de Zod.
- La propiedad de los IDs se valida antes de la suma y de los nombres duplicados:
  un ID ajeno responde `404 NOT_FOUND` aunque el payload tenga otros errores
  (`AC-AUTH-03`).
- Se añadieron pruebas de intercambio y rotación de los tres nombres, UUID mal
  formado, JSON malformado y contenido que no es JSON.

### Pruebas

- `npm run lint`: sin errores.
- `npm run typecheck`: sin errores.
- `npm run test`: 8 archivos, 46 pruebas aprobadas.

### Riesgos y pendientes

- Falta re-revisión del PR #14 y confirmar el CI del nuevo head.
- Las pruebas de UI y la verificación manual de `AC-UI-01` siguen como
  sugerencia de la revisión; no bloquean este corte.

---

## AI-014 - Cierre del PR de categorías y del issue #6

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #6 |
| Agente | `codigo` (orquestador principal) con revisión del subagente `revisor` |
| Rama | `docs/6-cierre-categorias` (registro posterior al merge de `feat/6-categorias`) |
| Commits | `19757c4` (merge commit) y esta entrada |
| Estado | Terminado |

### Tarea

Registrar el cierre real del PR #14 y del issue #6 tras la revisión final y el
merge a `develop`.

### Archivos

- `specs/ai-log.md` (esta entrada)

### Decisiones

- El subagente `revisor` emitió veredicto final `APROBADO` sin bloqueantes ni
  importantes pendientes sobre el head `bdc4a2d`.
- Se corrigió el bloqueante `B-01` con actualización en dos fases de nombres y
  la decisión `I-01` con `400 BAD_REQUEST` para UUID mal formado en el cuerpo.
- El PR #14 se fusionó con merge commit `19757c4`; la rama `feat/6-categorias`
  se eliminó en remoto.
- GitHub no cerró automáticamente el issue #6 al fusionar; se cerró manualmente
  tras verificar el merge y el CI de `develop`.
- Las entradas `AI-010` a `AI-013` se conservan sin reescribir como historial;
  esta entrada actualiza el estado final.
- Las sugerencias no bloqueantes de la revisión (pruebas de UI, casos límite de
  porcentajes/nombres, aislamiento de pruebas y tipos compartidos) quedan para
  tareas posteriores si el proyecto las requiere.

### Pruebas

- CI de `develop` tras el merge: run `49759665210` en verde (`Comprobar
  proyecto` y `Lint, tipos y pruebas`).
- Última ejecución local en la rama: lint y typecheck sin errores, 8 archivos y
  46 pruebas aprobadas.

### Riesgos y pendientes

- La creación de ingresos nuevos por API y su reparto con los porcentajes
  vigentes se verifica en el issue #5.
- La advertencia de deprecación de Node 20 en las actions de CI sigue sin
  afectar el resultado.
- Siguiente tarea funcional: issue #5 (ingresos), luego #7 (gastos), #8 (cierre),
  #9 (dashboard), #2 (MCP) y #10 (documentación/demo).

---

## AI-015 - Ingresos y reparto automático

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #5 |
| Agente | `codigo` (orquestador principal) |
| Rama | `feat/5-ingresos` |
| Commits | `9709910` y esta entrada |
| Estado | Terminado, pendiente de PR y revisión |

### Tarea

Implementar `GET/POST /api/incomes`, `GET/PATCH/DELETE /api/incomes/:id` y la
pantalla `/incomes` con reparto automático por mayor residuo, asignaciones
guardadas y protección de meses cerrados.

### Archivos

- `server/schemas/incomes.ts`, `server/services/incomes.ts`,
  `server/services/months.ts`, `server/utils/http.ts`
- `server/api/incomes/index.get.ts`, `index.post.ts`, `[id].get.ts`,
  `[id].patch.ts`, `[id].delete.ts`
- `app/pages/incomes.vue`, `app/layouts/default.vue`
- `tests/api/incomes.test.ts`, `tests/unit/money.test.ts`

### Decisiones

- `GET /api/incomes` usa el mes actual de `America/Panama` si `month` falta; un
  mes mal formado responde `400 BAD_REQUEST`. La lista se ordena por fecha
  descendente y luego por creación descendente.
- El alta valida monto entero `1..9_999_999_999`, fecha real `YYYY-MM-DD` y no
  futura (`422 FUTURE_DATE`), descripción opcional de 1 a 160 caracteres tras
  recortar y mes abierto (`409 MONTH_CLOSED`). `occurredOn` omitido usa hoy en
  `America/Panama`; el reparto usa los porcentajes vigentes y `allocateIncome`.
- Ingreso y tres asignaciones se insertan en una transacción inmediata; los
  porcentajes usados se guardan en `income_allocations`.
- `PATCH` rechaza un ingreso de mes cerrado, una fecha futura y mover a un mes
  cerrado. Cambiar el monto recalcula con los porcentajes guardados del ingreso
  (no con los actuales); cambiar de fecha a otro mes abierto conserva las
  asignaciones y sus porcentajes.
- `DELETE` elimina el ingreso y sus asignaciones solo en mes abierto; los
  recursos ajenos responden `404` y un UUID mal formado en `:id` responde `400
  BAD_REQUEST`.
- La pantalla `/incomes` permite filtrar por mes, registrar, editar y eliminar
  ingresos, muestra el desglose por categoría y convierte dólares a centavos con
  enteros.

### Pruebas

- `npm run lint`: sin errores.
- `npm run typecheck`: sin errores.
- `npm run test`: 9 archivos, 57 pruebas aprobadas.
- `npm run build`: compilación de producción correcta.
- Cobertura: AC-INC-01 a AC-INC-07, AC-MES-02, AC-VAL-01, AC-VAL-03, AC-AUTH-03,
  fecha por defecto, filtro por mes, JSON malformado, `415`, descripción,
  porcentajes guardados al editar, movimiento entre meses abiertos y bloqueo de
  meses cerrados.
- El PR supera ~400 líneas por ser el corte vertical completo de ingresos
  (backend, UI, dominio y pruebas); se justifica en el PR.

### Riesgos y pendientes

- El reflejo del monto editado en el dashboard (`AC-INC-05`) se verificará cuando
  exista `GET /api/dashboard` en el issue #9; aquí se comprueban las asignaciones
  guardadas y los totales.
- La creación de gastos reutilizará la protección de mes cerrado de
  `server/services/months.ts` en el issue #7.

---

## AI-016 - Cierre del PR de ingresos y del issue #5

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #5 |
| Agente | `codigo` (orquestador principal) con revisión del subagente `revisor` |
| Rama | `docs/5-cierre-ingresos` (registro posterior al merge de `feat/5-ingresos`) |
| Commits | `95adb2f` (merge commit) y `7f2ad90` (último commit del PR) |
| Estado | Terminado |

### Tarea

Registrar el cierre real del PR #16 y del issue #5 tras la revisión final y el
merge a `develop`.

### Archivos

- `specs/ai-log.md` (esta entrada)

### Decisiones

- El subagente `revisor` emitió veredicto final `APROBADO` sin bloqueantes ni
  importantes sobre el head `7f2ad90`.
- El PR #16 se fusionó con merge commit `95adb2f`; la rama `feat/5-ingresos` se
  eliminó en remoto.
- GitHub mantuvo el issue #5 abierto tras el merge a `develop`; se cerró
  manualmente tras verificar el CI de `develop`.
- Las entradas `AI-015` y previas se conservan sin reescribir.
- Las sugerencias no bloqueantes de la revisión (pruebas adicionales de `PATCH`,
  verificación manual de UI, cuerpo del commit funcional) quedan como mejoras
  futuras; el commit `9709910` no se reescribió y los próximos commits incluyen
  `Refs #<issue>`.

### Pruebas

- CI de `develop` tras el merge: run `49766399482` en verde (`Comprobar
  proyecto` y `Lint, tipos y pruebas`).
- Última ejecución local en la rama: lint y typecheck sin errores, 9 archivos y
  57 pruebas aprobadas, build de producción correcto.

### Riesgos y pendientes

- `AC-INC-05` respecto al dashboard se verificará en el issue #9 cuando exista
  `GET /api/dashboard`.
- La advertencia de deprecación de Node 20 en las actions de CI sigue sin
  afectar el resultado.
- Siguiente tarea funcional: issue #7 (gastos), luego #8 (cierre), #9
  (dashboard), #2 (MCP) y #10 (documentación/demo).

---

## AI-017 - Gastos por categoría

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #7 |
| Agente | `codigo` (orquestador principal) |
| Rama | `feat/7-gastos` |
| Commits | `31ce4aa` y esta entrada |
| Estado | Terminado, pendiente de PR y revisión |

### Tarea

Implementar `GET/POST /api/expenses`, `GET/PATCH/DELETE /api/expenses/:id` y la
pantalla `/expenses` con gasto en una sola categoría, sobregiro permitido y
protección de meses cerrados.

### Archivos

- `server/schemas/fields.ts`, `server/schemas/expenses.ts`,
  `server/schemas/incomes.ts`, `server/services/expenses.ts`
- `server/api/expenses/index.get.ts`, `index.post.ts`, `[id].get.ts`,
  `[id].patch.ts`, `[id].delete.ts`
- `app/pages/expenses.vue`, `app/layouts/default.vue`
- `tests/api/expenses.test.ts`

### Decisiones

- Se extraen a `server/schemas/fields.ts` los esquemas compartidos de UUID,
  fecha, monto y descripción opcional; `incomes` los reutiliza sin cambio de
  comportamiento.
- `GET /api/expenses` usa el mes actual de `America/Panama` si `month` falta y
  ordena por fecha descendente y luego creación descendente. Un mes mal formado
  responde `400 BAD_REQUEST`.
- `POST` valida categoría propia (`404 NOT_FOUND` si no existe o es ajena), UUID
  de categoría mal formado (`400 BAD_REQUEST`, consistente con la decisión I-01
  de categorías), monto `1..9_999_999_999`, fecha real no futura
  (`422 FUTURE_DATE`), descripción opcional de 1 a 160 tras recortar y mes
  abierto (`409 MONTH_CLOSED`). No se valida contra el disponible: el sobregiro
  está permitido y el gasto no se reparte ni crea asignaciones.
- `PATCH` verifica propiedad del gasto y del mes actual abierto, rechaza fecha
  futura y mes destino cerrado, valida categoría propia si cambia y actualiza
  solo los campos enviados; cambiar de categoría o monto modifica únicamente el
  registro, de modo que el dashboard del issue #9 calculará ambos disponibles.
  `description: null` limpia la descripción.
- `DELETE` elimina solo en mes abierto y responde `204`; recursos ajenos
  responden `404` y un UUID mal formado en `:id` responde `400 BAD_REQUEST`.
- La pantalla `/expenses` carga las categorías del usuario, permite filtrar por
  mes, registrar, editar, cambiar categoría/eliminar gastos y muestra el total
  del mes; convierte dólares a centavos con enteros.

### Pruebas

- `npm run lint`: sin errores.
- `npm run typecheck`: sin errores.
- `npm run test`: 10 archivos, 66 pruebas aprobadas.
- `npm run build`: compilación de producción correcta.
- Cobertura: AC-GAS-01 a AC-GAS-05, AC-MES-02, AC-VAL-01, AC-VAL-02, AC-VAL-03,
  AC-AUTH-03, categoría ajena o desconocida `404`, UUID de categoría mal formado
  `400`, JSON malformado `400`, `415`, fecha por defecto en `America/Panama`,
  filtro por mes, mes inválido, edición de monto/categoría/fecha/descripción,
  movimiento entre meses abiertos, bloqueo de meses cerrados y suma de varios
  gastos por categoría.
- El PR supera ~400 líneas por ser el corte vertical completo de gastos (API,
  validación, UI y pruebas); se justifica en el PR.

### Riesgos y pendientes

- El disponible negativo, la deuda y el gastado por categoría en el dashboard
  (`AC-GAS-02`, `AC-GAS-03`, `AC-GAS-04`) se verificarán en el issue #9 cuando
  exista `GET /api/dashboard`; aquí se comprueban persistencia, aceptación del
  sobregiro, aislamiento por categoría en los registros y cambio de categoría.
- La advertencia de deprecación de Node 20 en las actions de CI sigue sin
  afectar el resultado.
- Siguiente tarea funcional: issue #8 (cierre), luego #9 (dashboard), #2 (MCP)
  y #10 (documentación/demo).

---

## AI-018 - Cierre del PR de gastos y del issue #7

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #7 |
| Agente | `codigo` (orquestador principal) con revisión del subagente `revisor` |
| Rama | `docs/7-cierre-gastos` (registro posterior al merge de `feat/7-gastos`) |
| Commits | `b67bb0f` (merge commit) y `9fdbc9c` (último commit del PR) |
| Estado | Terminado |

### Tarea

Registrar el cierre real del PR #18 y del issue #7 tras la revisión final y el
merge a `develop`.

### Archivos

- `specs/ai-log.md` (esta entrada)

### Decisiones

- El subagente `revisor` emitió veredicto final `APROBADO` sin bloqueantes,
  importantes ni sugerencias sobre el head `9fdbc9c`.
- El PR #18 se fusionó con merge commit `b67bb0f`; la rama `feat/7-gastos` se
  eliminó en remoto.
- GitHub mantuvo el issue #7 abierto tras el merge a `develop`; se cerró
  manualmente tras verificar el CI de `develop`.
- Las entradas `AI-017` y previas se conservan sin reescribir.
- El alcance contable del dashboard quedó diferido al issue #9: este PR verifica
  persistencia de gastos, sobregiro aceptado, aislamiento por categoría y cambio
  de categoría en los registros.

### Pruebas

- CI de `develop` tras el merge: run `49819935075` en verde (`Comprobar
  proyecto` y `Lint, tipos y pruebas`).
- Última ejecución local en la rama: lint y typecheck sin errores, 10 archivos y
  66 pruebas aprobadas, build de producción correcto.

### Riesgos y pendientes

- `AC-GAS-02`, `AC-GAS-03` y `AC-GAS-04` respecto al disponible y la deuda se
  verificarán en el issue #9 cuando exista `GET /api/dashboard`.
- La advertencia de deprecación de Node 20 en las actions de CI sigue sin
  afectar el resultado.
- Siguiente tarea funcional: issue #8 (cierre), luego #9 (dashboard), #2 (MCP)
  y #10 (documentación/demo).

---

## AI-019 - Servicio de meses y cierre atómico

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #8 |
| Agente | `codigo` (subagente) |
| Rama | `feat/8-cierre` |
| Commits | Este commit (`Refs #8`) |
| Estado | Task 3 terminado; rutas HTTP pendientes del Task 4 |

### Tarea

Implementar el servicio de listado y detalle de meses, carry-in por categoría,
orden cronológico, idempotencia y cierre atómico con `BEGIN IMMEDIATE`, sin
endpoints ni UI.

### Archivos

- `server/services/months.ts`
- `tests/api/months.test.ts`
- `.superpowers/sdd/task-3-report.md`
- `specs/ai-log.md` (esta entrada)

### Decisiones

- Todas las consultas de negocio filtran por `user_id`; el carry-in viene de los
  balances del cierre de mayor `year_month` anterior, sin recurrir a saldos vivos
  ni netear categorías.
- `closeMonth` valida el orden y persiste el cierre más exactamente tres balances
  dentro de `withImmediateTransaction`; un cierre repetido retorna las filas
  guardadas existentes.
- El archivo indicado como prueba API valida directamente el servicio y SQLite:
  los endpoints de meses están asignados al Task 4 y no se añadieron en este
  alcance.
- No se actualiza `CHANGELOG.md`: este corte todavía no expone una funcionalidad
  accesible por HTTP; el cambio visible se documentará al integrar las rutas.

### Pruebas

- RED: `npm run test:api -- tests/api/months.test.ts` — 6 pruebas fallaron por
  ausencia de `closeMonth`/`getMonth`; las 44 pruebas existentes pasaron.
- GREEN focalizado: `npx vitest run tests/api/months.test.ts` — 8 pruebas
  aprobadas.
- `npm run test:api -- tests/api/months.test.ts` — 6 archivos y 51 pruebas
  aprobadas.
- `npm run lint` — sin errores.
- `npm run typecheck` — sin errores.

### Riesgos y pendientes

- La confirmación HTTP, autenticación de las rutas, acceso por API a meses ajenos,
  concurrencia entre solicitudes HTTP y mutaciones tras cierre se validarán en
  Task 4. La transacción inmediata, filtro de usuario e idempotencia ya están
  implementados en el servicio.

---

## AI-020 — Endpoints HTTP de meses y cierre manual

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #8 |
| Agente | `codigo` (subagente) |
| Rama | `feat/8-cierre` |
| Commits | `8db4015` (API); este commit agrega AI-020 |
| Estado | Task 4 terminado; verificación completa |

### Tarea

Exponer listado de meses, detalle y cierre manual como rutas Nitro autenticadas,
sin modificar el contrato ni el comportamiento de `server/services/months.ts`.

### Archivos

- `server/api/months/index.get.ts`
- `server/api/months/[month].get.ts`
- `server/api/months/[month]/close.post.ts`
- `tests/api/months.test.ts`
- `.superpowers/sdd/task-4-report.md`
- `CHANGELOG.md`
- `specs/ai-log.md` (esta entrada)

### Decisiones

- La autenticación ocurre antes de validar parámetros; errores de mes mal formado
  son 400, meses futuros 422 `FUTURE_MONTH`, y `limit` inválido 422
  `VALIDATION_ERROR`.
- El endpoint de cierre parsea una forma JSON permisiva y examina `confirm` por
  separado para devolver `CONFIRMATION_REQUIRED` cuando falta o no es `true`.
- Por decisión consultada durante Task 4, el detalle responde 404 cuando el
  período solo contiene cierre o movimientos de otros usuarios. La ruta detecta
  existencia; no devuelve ni incluye esos datos en la respuesta. El servicio
  mensual permanece sin cambios.
- El cierre concurrente se delega a la transacción inmediata e idempotente del
  servicio existente.

### Pruebas

- RED: pruebas HTTP añadidas antes de las rutas; sin rutas, el fallback devolvió
  HTML en vez del contrato esperado.
- `npx vitest run tests/api/months.test.ts` — 1 archivo, 13 pruebas aprobadas.
- `npm run test:api -- tests/api/months.test.ts` — 6 archivos, 56 pruebas
  aprobadas.
- `npm run test` — 12 archivos, 84 pruebas aprobadas.
- `npm run lint` — sin errores.
- `npm run typecheck` — sin errores.
- `git diff --check` — sin errores.

### Riesgos y pendientes

- La regla de 404 para mes ajeno se implementa en el borde HTTP para no ampliar el
  contrato de servicio. Si en el futuro se define identificador de recurso de
  mes, revisar si esta comprobación temporal debe sustituirse por esa identidad.
- No se revalidó aquí el bloqueo de ingresos/gastos después de un cierre; el
  alcance de Task 4 es rutas mensuales y eso queda para pruebas integrales del
  issue #8.

---

## AI-021 — Evitar oráculo de actividad ajena en detalle mensual

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #8 |
| Agente | `codigo` (subagente) |
| Rama | `feat/8-cierre` |
| Commits | Este commit (`Refs #8`) |
| Estado | Terminado; corrección revisada y verificada |

### Tarea

Corregir el hallazgo bloqueante de revisión de Task 4: un mes sin datos propios
responde `open` aunque otro usuario tenga actividad en ese período, sin filtrar
la existencia de esa actividad.

### Archivos

- `server/api/months/[month].get.ts`
- `tests/api/months.test.ts`
- `.superpowers/sdd/task-4-report.md`
- `CHANGELOG.md`
- `specs/ai-log.md` (esta entrada)

### Decisiones

- La ruta de detalle mensual delega a `getMonth(user.id, month)` y no consulta
  globalmente cierres ni movimientos con `user_id` distinto. El servicio ya filtra
  los datos propios por usuario y devuelve `open` si no existe cierre propio.
- La ruta mensual representa una consulta de período, no un recurso ajeno
  explícito con identidad propia. Las rutas de recursos ajenos explícitos
  conservan su respuesta 404; no se modificaron otros endpoints ni el servicio.
- Se añade regresión HTTP para cierre, ingreso y gasto ajenos; los tres casos se
  comparan con un mes sin actividad para el usuario autenticado.

### Pruebas

- RED: `npx vitest run tests/api/months.test.ts` — 2 fallos esperados con 404 en
  lugar de `200 open` para actividad ajena.
- GREEN focalizado: `npx vitest run tests/api/months.test.ts` — 1 archivo, 14
  pruebas aprobadas.
- `npm run lint` — sin errores.
- `npm run typecheck` — sin errores.
- `npm run test` — 12 archivos, 85 pruebas aprobadas.
- `git diff --check` — sin errores.

### Riesgos y pendientes

- La instrucción explícita de esta corrección prevalece sobre la interpretación
  anterior de `AC-AUTH-03` aplicada a un período mensual. No se modificaron las
  specs generales ni el contrato de endpoints ajenos a esta ruta.

---

## AI-022 — Pantalla de meses y cierre manual

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #8 |
| Agente | `codigo` (subagente) |
| Rama | `feat/8-cierre` |
| Commits | `10a5785` (UI); commit de este registro (documentación) |
| Estado | Implementado; checks automáticos aprobados; verificación manual pendiente |

### Tarea y criterios

Implementar Task 5 del brief `.superpowers/sdd/task-5-brief.md`: navegación y página `/months` para consulta de meses y cierre confirmado. Criterio UI relacionado: `AC-UI-04`.

### Archivos

- `app/layouts/default.vue`
- `app/pages/months.vue`
- `.superpowers/sdd/task-5-report.md`
- `CHANGELOG.md`
- `specs/ai-log.md` (esta entrada)

### Decisiones

- Se obtiene el mes inicial de la primera entrada del listado, que incluye el mes en curso; la carga sucede en `onMounted`, solo en el navegador.
- La vista usa `$fetch`, confirma con `window.confirm`, envía `{ confirm: true }` y recarga listado y detalle tras el cierre.
- No se implementan cálculos contables ni persistencia en Vue; los montos se presentan con `formatUsd`.
- El diálogo explica que el cierre guarda los balances y vuelve el mes inmutable. La API de un mes abierto no entrega valores de previsualización y no se amplió el contrato.

### Pruebas

- `npm run lint` — correcto.
- `npm run typecheck` — correcto.
- `npm run build` — correcto, con advertencias no bloqueantes de `css.devSourcemap` deprecado y tiempos del plugin.
- `npm test` — 12 archivos, 85 pruebas aprobadas.
- `git diff --cached --check` — correcto antes del commit de UI.
- Checklist manual de navegador registrado en `.superpowers/sdd/task-5-report.md`, pendiente de ejecución.

### Riesgos y pendientes

- Si `AC-UI-04` requiere previsualización de importes exactos y no solo explicar el efecto del cierre, se necesita una decisión e información entregada por el servidor; no se calcula en la UI.
- Falta ejecutar el checklist manual en navegador.

---

## AI-023 — Pruebas automatizadas de UI para meses

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #8 |
| Agente | `pruebas` (subagente) |
| Rama | `feat/8-cierre` |
| Commits | Este commit (`Refs #8`) |
| Estado | Terminado; pruebas automatizadas aprobadas |

### Tarea y criterio

Añadir cobertura de componente para Task 5 de `/months`, asociada a `AC-UI-04`: carga inicial, selección de mes, confirmación y cancelación del cierre, estado pendiente durante la petición y tratamiento uniforme de errores.

### Archivos

- `tests/ui/months.test.ts`
- `vitest.ui.config.ts`
- `vitest.config.ts`
- `package.json`, `package-lock.json`
- `.superpowers/sdd/task-5-report.md`
- `specs/ai-log.md` (esta entrada)

### Decisiones

- Se usa `mountSuspended` de `@nuxt/test-utils/runtime`; se agregan `@vue/test-utils` y `@testing-library/vue`, requeridos como peers para el montaje.
- La suite UI corre con configuración Nuxt separada para no cambiar el entorno Node de las pruebas API/dominio. `npm test` ejecuta ambas suites; el comando focalizado es `npx vitest run --config vitest.ui.config.ts tests/ui/months.test.ts`.
- No se modifica lógica de producción ni contabilidad. No se genera cobertura instrumentada en esta ejecución.

### Pruebas

- `npm run lint` — correcto (exit 0).
- `npm run typecheck` — correcto (exit 0).
- `npx vitest run --config vitest.ui.config.ts tests/ui/months.test.ts` — 1 archivo, 5 pruebas aprobadas.
- `npm test` — suite Node: 12 archivos y 85 pruebas aprobadas; suite Nuxt UI: 1 archivo y 5 pruebas aprobadas.
- `git diff --check` — sin errores.

### Riesgos y pendientes

- La verificación manual en navegador del checklist original de Task 5 sigue pendiente; esta entrada acredita la cobertura automatizada solicitada, no reemplaza esa verificación.

---

## AI-024 — Regresión de cierres, deuda y API de meses

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #8 |
| Agente | `pruebas` (subagente) |
| Rama | `feat/8-cierre` |
| Commits | `b1066cde84d287aadd513f26b268acb465e9dff0` |
| Estado | Terminado; AC-AUTH-03 armonizado posteriormente en AI-025 y el criterio de aceptación |

### Tarea

Ampliar las pruebas unitarias de dominio y de integración de meses para AC-CIE-01..06, AC-DEU-01..05, AC-MES-02/04, AC-VAL-01/03 y AC-AUTH-03. Buscar defectos de cálculo en cierre/deuda y ejecutar las puertas de calidad indicadas por Task 6.

### Archivos

- `tests/unit/closure.test.ts`
- `tests/api/months.test.ts`
- `.superpowers/sdd/task-6-report.md`
- `specs/ai-log.md` (esta entrada)

### Decisiones

- No se modificó código de producción: los casos cubiertos pasaron sin defectos del cierre reproducibles.
- Para la consulta mensual de otro usuario, se conserva la respuesta neutral del estado propio (`200 open` si no hay estado propio); la ruta usa `YYYY-MM` y no ofrece una referencia a un cierre ajeno por ID. La decisión quedó armonizada en AC-AUTH-03 y AI-025 para evitar un oráculo de actividad.
- Las rutas de meses no reciben UUID; se prueba `400 BAD_REQUEST` ante selector mensual malformado. Las rutas de recursos direccionados por UUID están cubiertas en las suites de ingresos/gastos.
- No existe script de cobertura en `package.json`; no se midió cobertura instrumentada.

### Pruebas

- `npx vitest run tests/unit/closure.test.ts tests/api/months.test.ts` — 2 archivos, 28 pruebas aprobadas.
- `npm run lint` — correcto.
- `npm run typecheck` — correcto.
- `npm run test` — 12 archivos y 94 pruebas aprobadas; suite UI, 1 archivo y 5 pruebas aprobadas.
- `npm run build` — correcto; advertencias no bloqueantes por `css.devSourcemap` deprecado y tiempos de callbacks de plugins.
- `npm run lint && npm run typecheck && npm run test && npm run build` — secuencia completa correcta.
- `.github/workflows/ci.yml` — verificado: ejecuta lint, typecheck y pruebas cuando existe `package.json`; el preflight informa si falta sin ejecutar calidad.
- `git diff --check` — sin errores.

### Riesgos y pendientes

- Decisión resuelta: los períodos mensuales son vistas neutrales por usuario; los recursos ajenos identificables por ID mantienen `404 NOT_FOUND`. La decisión quedó documentada en AC-AUTH-03 y AI-025.

---

## AI-025 — Resolución aprobada de aislamiento mensual

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #8 |
| Agente | `revisor` / orquestador |
| Rama | `feat/8-cierre` |
| Commits | `4160256 docs(cierre): aclara aislamiento mensual`, `b52dc21 docs(cierre): armoniza aislamiento mensual` |
| Estado | Terminado; decisión aprobada para el MVP |

### Tarea

Cerrar la ambigüedad de aislamiento en `GET /api/months/:month` detectada por la revisión de Task 6.

### Archivos

- `.superpowers/sdd/task-6-report.md`
- `specs/ai-log.md` (esta entrada)

### Decisiones

- `GET /api/months/:month` representa una vista neutral del período del usuario autenticado, no un cierre identificable ajeno por ID.
- La ruta no consulta ni revela cierres/movimientos ajenos. Si no existe cierre propio, devuelve `200 open` con `closure: null`, incluso si otros usuarios tienen actividad en el mismo `YYYY-MM`.
- Un recurso ajeno identificable por ID —por ejemplo, ingreso, gasto o categoría— conserva `404 NOT_FOUND`.
- Esta decisión reemplaza la expectativa anterior de `404` para un período ajeno sin dirección por ID y queda aprobada explícitamente para la implementación MVP de #8.

### Pruebas

- `tests/api/months.test.ts` confirma que otro usuario no altera la vista mensual propia y que no se revela su cierre/movimientos.
- Las suites de ingresos/gastos conservan `404` para recursos ajenos por ID.

### Riesgos y pendientes

- Sin pendientes abiertos: `AC-AUTH-03` ya distingue recursos identificables por ID de períodos mensuales neutrales por usuario.

---

## AI-026 - Dashboard mensual y documentación de ejecución

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #9 |
| Agente | codigo |
| Rama | feat/9-dashboard |
| Commits | b1d2032, a777a49, 6823dd1, 3482e8a, 565b17a, fc6a278 |
| Estado | Pull request 21 pendiente de revisión y merge |

### Tarea

Completar el dashboard mensual y actualizar el README con ejecución local, migración, calidad y servidor de desarrollo.

### Archivos

- server/services/dashboard.ts
- server/api/dashboard.get.ts
- app/pages/index.vue
- tests/api/dashboard.test.ts
- README.md
- CHANGELOG.md
- specs/ai-log.md

### Decisiones

- Dashboard abierto calcula desde el último cierre sin mezclar categorías.
- Dashboard cerrado usa month_category_balances.
- Meses pendientes devuelven 409 MONTH_STATE_CONFLICT.
- README documenta requisitos, migración, desarrollo y pruebas reales.

### Pruebas

- Node: 99 pruebas aprobadas en 13 archivos.
- UI: 6 pruebas aprobadas en 2 archivos.
- API dashboard: 5 pruebas aprobadas.
- lint y typecheck aprobados.
- build aprobado.

### Riesgos y pendientes

- Falta revisión especializada, CI completa y merge de PR 21 a develop.
- Corrección posterior registrada por commit 3482e8a: aviso de deuda en UI, importes guardados del cierre e aislamiento multiusuario.
- Validación posterior registrada por commit fc6a278: el query month usa Zod y rechaza formatos/valores duplicados.

---

## AI-027 - Evidencia final y validacion Zod del dashboard

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #9 |
| Agente | codigo / revisor |
| Rama | feat/9-dashboard |
| Commits | b1d2032, a777a49, 6823dd1, 3482e8a, 565b17a, fc6a278, 0f41919 |
| Estado | Terminado; aprobacion y merge pendientes |

### Tarea

Completar el registro final de la implementacion del dashboard y registrar la validacion Zod del query month solicitada durante la revision.

### Archivos

- server/schemas/months.ts
- server/api/dashboard.get.ts
- tests/api/dashboard.test.ts
- specs/ai-log.md

### Decisiones

- AI-026 se conserva sin reescribir; esta entrada append-only registra el head final y la correccion posterior.
- monthQuerySchema valida el query month como YYYY-MM y rechaza valores duplicados; el endpoint conserva 400 BAD_REQUEST para formato invalido.
- El commit 3482e8a conserva el aviso de deuda en UI y las regresiones de cierre e aislamiento.

### Pruebas

- npm run lint: aprobado.
- npm run typecheck: aprobado.
- npm run test: 99 pruebas Node en 13 archivos y 6 pruebas UI en 2 archivos, aprobadas.
- npm run build: aprobado.
- GitHub CI run 49923691131: preflight, lint, typecheck y pruebas aprobados.

### Riesgos y pendientes

- Falta aprobacion final del revisor y merge de PR 21 a develop.

---

## AI-028 - Finalizacion MCP y UI de categorias

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #2, #10 |
| Agente | codigo / revisor |
| Rama | feat/2-mcp-readonly |
| Commits | pendiente |
| Estado | Implementacion pendiente de pruebas, revision y merge |

### Tarea

Completar el servidor MCP MVP de solo lectura, la cobertura UI de categorias y la documentacion de demostracion sin implementar funcionalidades de Version 2.

### Archivos

- mcp/index.ts
- mcp/server.ts
- tests/mcp/server.test.ts
- tests/ui/categories.test.ts
- package.json
- README.md
- CHANGELOG.md
- specs/ai-log.md

### Decisiones

- MCP local por stdio con una sola herramienta get_month_summary.
- FINANZAS_USER_ID obligatorio y UUID valido; SQLite se abre readonly para la conexion MCP.
- El resumen MCP reutiliza getDashboard y no expone escritura, SQL libre ni archivos.
- AC-UI-01 se cubre con Vitest/Vue Test Utils y bloquea sumas distintas de 10000 bp.
- No se implementa ninguna capacidad de Version 2.

### Pruebas

- MCP: 5 pruebas aprobadas entre servidor y SQLite readonly.
- UI categorias: 1 prueba aprobada.
- lint y typecheck aprobados antes del commit.

### Riesgos y pendientes

- Completar suite completa, build, revision, PR y merge a develop antes de cerrar los issues #2 y #10.

---

## AI-029 - Evidencia final MCP y cumplimiento MVP

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #2, #10 |
| Agente | codigo / revisor |
| Rama | feat/2-mcp-readonly |
| Commits | 2c1b80f, 3873513, 6b1f0f7, 8bccee5 |
| Estado | Terminado; revision y merge pendientes |

### Tarea

Completar las correcciones del MCP readonly, cerrar la cobertura de errores AC-IA-03 y documentar el uso local del servidor con PowerShell y Bash.

### Archivos

- mcp/server.ts
- server/services/dashboard.ts
- tests/mcp/server.test.ts
- tests/ui/categories.test.ts
- README.md
- specs/ai-log.md

### Decisiones

- El MCP mantiene una conexion better-sqlite3 readonly y pasa su Drizzle DB a getDashboard para todas las consultas.
- Los errores AppError conservan code y los errores inesperados se sanitizan como INTERNAL_ERROR.
- La herramienta se prueba por protocolo in-memory para aislamiento, FUTURE_MONTH y MONTH_STATE_CONFLICT.
- AI-028 se conserva sin reescribir; esta entrada append-only registra el estado final de la correccion.

### Pruebas

- MCP: 7 pruebas aprobadas.
- UI categorias: 1 prueba aprobada.
- Suite completa previa: 104 pruebas Node y 7 pruebas UI aprobadas.
- lint y typecheck aprobados.
- build aprobado.

---

## AI-030 - Normalizacion INVALID_MONTH del MCP

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-16 |
| Issue | #2, #10 |
| Agente | codigo / revisor |
| Rama | feat/2-mcp-readonly |
| Commits | 2c1b80f, 3873513, 6b1f0f7, 8bccee5, b8fd340 |
| Estado | Implementacion completa; revision final pendiente |

### Tarea

Añadir la normalizacion INVALID_MONTH al contrato MCP y completar el registro append-only con la evidencia final.

### Archivos

- mcp/server.ts
- tests/mcp/server.test.ts
- specs/ai-log.md
- README.md

### Decisiones

- El input MCP month acepta texto libre y valida formato YYYY-MM dentro del handler para devolver INVALID_MONTH de forma uniforme.
- Los meses de imposible fecha como 2020-99 y formatos como 2020-2 retornan INVALID_MONTH.
- FUTURE_MONTH y MONTH_STATE_CONFLICT conservan su codigo AppError.
- AI-028 y AI-029 no se reescriben.

### Pruebas

- npx vitest run tests/mcp/server.test.ts: 7 pruebas MCP aprobadas.
- npm run lint y npm run typecheck: aprobados.
- npm run test: 105 pruebas Node y 7 UI aprobadas.
- npm run build: aprobado con advertencias informativas.

---

## AI-031 - Correccion final de validacion y registro MCP

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-17 |
| Issue | #2, #10 |
| Agente | codigo / revisor |
| Rama | feat/2-mcp-readonly |
| Commits | 2c1b80f, 3873513, 6b1f0f7, 8bccee5, b8fd340, f2c740f, pendiente correccion 0000-01 |
| Estado | Implementacion en revision final |

### Tarea

Completar la validacion del ano 0000 en el MCP y registrar append-only la correccion del registro historico sin reescribir AI-028, AI-029 o AI-030.

### Archivos

- mcp/server.ts
- tests/mcp/server.test.ts
- specs/ai-log.md

### Decisiones

- La validacion MCP rechaza year menor que 1, month menor que 1 y month mayor que 12 con INVALID_MONTH.
- Los errores FUTURE_MONTH y MONTH_STATE_CONFLICT se conservan mediante AppError.
- No se reescriben entradas anteriores. Las correcciones se registran append-only.

### Pruebas

- Test RED verifico que 0000-01 devolvia BAD_REQUEST.
- Test GREEN verifica 2020-99, 2020-2 y 0000-01 con INVALID_MONTH.
- MCP: 7 pruebas aprobadas antes de la suite final.

### Riesgos y pendientes

- Revisar la suite completa, CI nueva y actualizar el PR antes de fusionar.

---

## AI-032 - Correccion del registro historico y evidencia final

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-17 |
| Issue | #2, #10 |
| Agente | codigo / revisor |
| Rama | feat/2-mcp-readonly |
| Commits | 2c1b80f, 3873513, 6b1f0f7, 8bccee5, b8fd340, f2c740f, 6023268, commit de esta entrada |
| Estado | Terminado; pendiente aprobacion final y merge del PR #23 |

### Tarea

Restaurar el contenido original de AI-028 sin reescribir entradas, completar la evidencia de AI-030 mediante una entrada nueva y dejar el registro listo para revision final.

### Archivos

- specs/ai-log.md

### Decisiones

- El commit 6b1f0f7 modifico AI-028 de pendiente a 2c1b80f; esta correccion restaura el texto original de AI-028 y deja constancia del incidente en esta entrada nueva.
- AI-030 omitio el commit f2c740f, no incluyo riesgos y declaro 105 pruebas Node; los datos correctos son: commits 2c1b80f, 3873513, 6b1f0f7, 8bccee5, b8fd340 y f2c740f, y la suite final fue de 106 pruebas Node y 7 UI.
- AI-028 a AI-031 no se editan; toda aclaracion queda en esta entrada append-only.
- El mapeo INVALID_MONTH cubre formato invalido, meses 2020-99 y 2020-2, y ano 0000; FUTURE_MONTH y MONTH_STATE_CONFLICT se preservan.

### Pruebas

- npm run lint: aprobado.
- npm run typecheck: aprobado.
- npm run test: 106 pruebas Node en 14 archivos y 7 pruebas UI en 3 archivos, aprobadas.
- npm run build: aprobado con advertencias informativas de css.devSourcemap y tiempos de callbacks.
- GitHub CI run 49941186650 sobre 6023268: success con lint, typecheck y pruebas.

### Riesgos y pendientes

- CI no ejecuta build; el build solo se verifico localmente.
- El historial del PR conserva el commit 6b1f0f7 que edito AI-028; el archivo final restaura la entrada original y lo documenta aqui.
- AI-030 queda con datos incompletos en el historial; esta entrada contiene la evidencia corregida.
- No se implementa ninguna funcionalidad de Version 2.
- Falta aprobacion final del revisor y merge del PR #23 a develop.

---

## AI-033 - README de ejecucion y demostracion del MVP

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-17 |
| Issue | #25 |
| Agente | documentacion |
| Rama | docs/25-readme-ejecucion-demo |
| Commits | commit de esta entrada |
| Estado | Implementacion completa; pendiente revision y merge |

### Tarea

Actualizar el README de develop con el estado real del MVP, la estructura del repositorio, la puesta en marcha, los comandos de calidad y un flujo de demostracion detallado, dado que main aun mostraba la fase 0 hasta fusionar el PR #24.

### Archivos

- README.md
- CHANGELOG.md
- specs/ai-log.md

### Decisiones

- El estado del proyecto declara el MVP implementado y ejecutable; no se afirma que falte codigo.
- La estructura del repositorio refleja app, server, shared, mcp, tests, specs y archivos de configuracion reales.
- La puesta en marcha incluye variantes PowerShell y Bash para crear .env y generar NUXT_JWT_SECRET.
- Se documenta que db:migrate y mcp no leen .env y requieren exportar DATABASE_PATH si se personaliza.
- La demo usa meses 2020-01 y 2020-02 con fechas en formato dd/mm/aaaa (15/01/2020, 20/01/2020 y 01/02/2020), montos y resultados esperados verificables.
- Se explica como obtener FINANZAS_USER_ID mediante /api/auth/me o consulta readonly a SQLite local.

### Pruebas

- npm run lint: aprobado.
- npm run typecheck: aprobado.
- npm run test: 106 pruebas Node en 14 archivos y 7 pruebas UI en 3 archivos, aprobadas.

### Riesgos y pendientes

- Los cambios de README en develop solo llegan a main cuando el usuario fusione el PR #24.
- No se modifica codigo de aplicacion ni funcionalidades de Version 2.
