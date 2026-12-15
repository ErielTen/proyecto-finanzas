# AGENTS.md — Gobernanza del proyecto

> Lee este archivo completo antes de tocar el repositorio. La fuente de verdad
> del producto son las specs de `specs/`. Si algo no está especificado, **detente
> y pregunta**; no inventes reglas de negocio.

## 1. Contexto

Aplicación web de finanzas personales para repartir cada ingreso entre tres
categorías definidas por el usuario, controlar gastos por categoría y arrastrar
la deuda de cada categoría mes a mes sin afectar a las demás.

- **Stack aprobado:** Nuxt + TypeScript, API REST en Nitro, SQLite con Drizzle
  ORM, interfaz con Nuxt UI + Tailwind y pruebas con Vitest.
- **IA:** servidor MCP local de solo lectura y skill `analisis-financiero`.
- **Moneda:** USD, locale `es-PA`.
- **Zona horaria de negocio:** `America/Panama` (UTC-5, sin horario de verano).
- **Repositorio:** público en GitHub; sin secretos ni datos personales.
- **Ramas:** `develop` integra; `main` es estable y solo la fusiona el usuario.
- **Estado actual:** fase 0, solo especificación y gobernanza. Todavía no existe
  código de aplicación ni `package.json`.

## 2. Orden de prioridad de las fuentes

Cuando dos documentos se contradigan, aplica este orden y registra la decisión:

1. Decisión explícita del usuario en el issue, PR o conversación.
2. `specs/business-rules.md`.
3. `specs/acceptance-criteria.md`.
4. `specs/data-model.md` y `specs/api.md`.
5. `specs/architecture.md` y `specs/outcome.md`.
6. `README.md` y `CHANGELOG.md`.

Una contradicción no se resuelve en silencio: se abre un issue de decisión, se
consulta al usuario y se anota en `specs/ai-log.md`.

## 3. Agentes del proyecto

Los subagentes viven en `.opencode/agents/` y se cargan al reiniciar opencode.

| Agente | Cuándo usarlo | Puede escribir |
| --- | --- | --- |
| `requisitos` | Alcance, historias, reglas `BR-*`, criterios `AC-*`, ambigüedades | `specs/outcome.md`, `specs/business-rules.md`, `specs/acceptance-criteria.md` |
| `diseno` | Arquitectura, contrato REST, modelo de datos, ADR | `specs/architecture.md`, `specs/api.md`, `specs/data-model.md` |
| `codigo` | Implementar endpoints, dominio, persistencia, UI y MCP | Código, configuración y pruebas necesarias |
| `pruebas` | Pruebas unitarias/integración, regresión y cobertura | Pruebas y reportes de defectos |
| `revisor` | Revisión de PR contra specs, seguridad y calidad | Solo lectura; veredicto |
| `documentacion` | README, CHANGELOG, guías, `ai-log` y skill de IA | Documentación y `.opencode/skills/` |

Un agente no debe asumir el rol de otro. Si detecta trabajo fuera de su rol, lo
reporta y crea o propone un issue.

## 4. Flujo obligatorio

Toda tarea no trivial sigue este flujo:

```
issue -> rama -> commits -> pull request -> revisión -> merge
```

### 4.1 Issue

- Toda tarea empieza con un issue en GitHub. Si no existe, créalo con `gh issue
  create`.
- El issue debe incluir: contexto, resultado esperado, alcance, fuera de
  alcance, criterios de aceptación (`AC-*`) y riesgos.
- Una tarea solo puede cerrarse si todos sus `AC-*` están verificados.
- Excepción: la corrección de una errata en documentación puede ir directo a
  una rama `docs/` con una entrada en `specs/ai-log.md`. Aun así requiere PR y
  revisión.

### 4.2 Rama

- Crea la rama desde `develop` actualizado: `git switch develop`,
  `git pull --ff-only`, `git switch -c <tipo>/<issue>-<slug>`.
- Tipos permitidos: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`.
- Ejemplos: `feat/12-cierre-mes`, `fix/18-redondeo-centavos`,
  `docs/21-api-dashboard`.
- No trabajes directamente sobre `develop` ni `main`. No hagas `push --force`
  sobre ramas compartidas.

### 4.3 Commits

- Usa Conventional Commits en español, imperativo y en una sola línea de máximo
  72 caracteres: `tipo(alcance): descripción`.
- Un commit = un cambio lógico. No mezcles refactor, formato y funcionalidad.
- El cuerpo explica el **por qué**, no repite el diff. El pie referencia el
  issue: `Refs #12` o `Closes #12` cuando corresponda.
- Antes de cada commit ejecuta lint, typecheck y las pruebas relevantes. No
  commitees con pruebas rojas.
- Nunca commitees secretos, `.env`, la base SQLite, `node_modules`, archivos
  generados ni capturas temporales.
- Los commits del proyecto pueden ser del usuario o del agente. Los commits del
  agente usan **autor propio** y no modifican la configuración global de Git:

```bash
git -c user.name="Finanzas Agent" -c user.email="agent@finanzas.local" commit --author="Finanzas Agent <agent@finanzas.local>" -m "feat(api): agrega cierre de mes"
```

- El committer también queda como `Finanzas Agent` solo para ese comando. No
  uses `git config --global` para cambiarlo.
- Si un agente trabaja en una rama creada por el usuario, conserva el autor
  humano en los commits humanos y usa el autor de agente solo en los propios.

### 4.4 Pull request

- Publica la rama y abre el PR con `gh pr create --base develop --head <rama>`.
- El título sigue Conventional Commits. El cuerpo debe incluir:

```markdown
## Qué
## Por qué
## Cómo
## Pruebas ejecutadas
## Riesgos
## Criterios de aceptación
Closes #<issue>
```

- El PR debe ser pequeño y revisable. Si supera ~400 líneas de diff, divide la
  tarea o justifica el tamaño.
- Marca el PR como borrador hasta que lint, typecheck y pruebas pasen.
- GitHub Actions MUST ejecutar lint, typecheck y pruebas en cada PR. El workflow
  vive en `.github/workflows/ci.yml`; si aún no existe `package.json`, lo informa
  y no simula un resultado verde.

### 4.5 Revisión

- El PR requiere revisión del subagente `revisor` y, cuando exista, de una
  persona. No se habilita auto-merge de GitHub; el agente puede fusionar
  manualmente a `develop` tras la aprobación.
- El revisor entrega hallazgos clasificados como `bloqueante`, `importante` o
  `sugerencia`, con archivo, línea y regla incumplida (`BR-*`/`AC-*`).
- Se corrige con commits nuevos. No se reescribe la historia del PR ni se hace
  force-push para ocultar cambios.
- Un PR con hallazgos bloqueantes no se fusiona.

### 4.6 Merge

- Requisitos para fusionar: CI en verde, revisión aprobada, sin bloqueantes,
  `specs/ai-log.md` actualizado y `CHANGELOG.md` actualizado si el cambio es
  visible.
- El agente MAY fusionar su PR a `develop` cuando CI está en verde y el
  `revisor` aprobó sin bloqueantes.
- `main` solo lo fusiona el usuario. El agente MUST NOT fusionar a `main` ni
  habilitar auto-merge.
- Usa merge commit para conservar la historia del PR:
  `gh pr merge <número> --merge --delete-branch`. No uses squash ni rebase.
- Después del merge, verifica que el issue quedó cerrado y que `develop` sigue
  en verde.
- No se fusiona un PR que agregue funcionalidad fuera del alcance sin issue y
  aprobación explícita.

## 5. Registro obligatorio en `specs/ai-log.md`

- Toda tarea de un agente debe registrarse en `specs/ai-log.md` antes de
  declararse terminada.
- El archivo es append-only: no borres ni reescribas entradas anteriores.
- Cada entrada usa un ID secuencial `AI-###` y contiene como mínimo:
  fecha, issue, tarea, agente, rama, commits, archivos, decisiones, pruebas,
  riesgos y estado.
- Si la tarea no tiene issue (por ejemplo, el bootstrap inicial), indícalo como
  `bootstrap` y explica por qué.
- No incluyas secretos, tokens ni datos personales en el log.

## 6. Puertas de calidad

Antes de pedir revisión:

- `npm run lint` sin errores.
- `npm run typecheck` sin errores.
- `npm run test` sin fallos.
- CI en verde; el workflow no simula éxito si falta `package.json`.
- Cobertura de las reglas de dinero y cierres revisada.
- Specs y `specs/ai-log.md` actualizados.
- Sin `TODO` sin issue asociado.
- Sin secretos ni datos personales en el diff.

Los comandos exactos se definirán en `package.json` cuando exista código. Hasta
entonces, esta sección es un compromiso, no una instrucción ejecutable.

## 7. Reglas de alcance

**MVP:** autenticación, tres categorías con porcentajes, ingresos con reparto
automático, gastos por categoría, cierre manual con confirmación y orden
cronológico, mes cerrado inmutable, arrastre de sobrante y deuda por categoría,
dashboard (asignado, gastado, disponible, deuda), servidor MCP de solo lectura
con skill `analisis-financiero` y CI con lint, typecheck y pruebas.

**Versión 2:** reapertura, recálculo en cascada, cierres provisionales, cierre
automático, arrastre desde mes abierto, `month_events` y rate limit. No se
implementa sin issue, migración y pruebas propias.

**Extras fuera del MVP:** historial avanzado, alertas, reportes, metas,
gráficos, exportación PDF/Excel, notificaciones e integraciones externas. No se
implementan sin un issue aprobado y una actualización de specs.

## 8. Seguridad y datos

- Contraseñas con hash (bcrypt o argon2id); nunca en texto plano ni en logs.
- Sesión con JWT en cookie `HttpOnly`, `SameSite=Lax`, `Secure` en producción.
- Toda consulta filtra por `user_id`. Un recurso ajeno responde `404`.
- Validación de entrada con Zod en el borde de la API.
- Sin secretos en el repositorio. Usa variables de entorno y documenta sus
  nombres, nunca sus valores.
- El repositorio es público: no incluyas datos personales, correos reales,
  tokens, capturas con datos ni archivos de usuario.
- La base SQLite es datos locales del usuario: no se commitea. Haz copia de
  seguridad antes de migrar.
- El MCP de IA es de solo lectura, local (`stdio`), con usuario en
  `FINANZAS_USER_ID`; no expone escritura, SQL libre ni archivos.
- El rate limit de login es Versión 2; no se exige en el MVP.

## 9. Convenciones

- Documentación, UI y mensajes de error visibles en español. Identificadores de
  código en inglés.
- TypeScript estricto; evita `any`. Prefiere tipos derivados de Zod y Drizzle.
- Dinero en centavos enteros (`amountCents`). Porcentajes en puntos base
  (`percentageBp`, 10000 = 100.00%). Nunca uses flotantes para dinero.
- Fechas de negocio `YYYY-MM-DD` y meses `YYYY-MM`; timestamps UTC ISO 8601.
- Componentes Vue con `<script setup lang="ts">`; lógica de negocio en
  `server/services` o `shared/domain`, no en la vista.
- No agregues comentarios obvios. Documenta solo decisiones no evidentes.
- No agregues dependencias si el stack aprobado ya resuelve el problema.

## 10. Comandos previstos

Se implementarán cuando exista el proyecto Nuxt:

| Comando | Uso |
| --- | --- |
| `npm install` | Instalar dependencias |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run lint` | ESLint |
| `npm run typecheck` | `nuxt typecheck` |
| `npm run test` | Vitest |
| `npm run test:unit` | Pruebas de dominio |
| `npm run test:api` | Pruebas de integración de API |
| `npm run test:mcp` | Pruebas del servidor MCP |
| `npm run db:generate` | Generar migración Drizzle |
| `npm run db:migrate` | Aplicar migraciones |

No inventes scripts que no existan. Si faltan, informa el bloqueo. El CI vive en
`.github/workflows/ci.yml` y ejecuta lint, typecheck y pruebas cuando existe
`package.json`; hasta entonces solo informa que la fase de código no comenzó.

## 11. Bootstrap del repositorio

- El repositorio remoto es público, en GitHub, con nombre `proyecto-finanzas`.
  Se creó con `gh` al primer commit.
- La rama local `master` se renombró a `main`, se creó el remoto y se registró
  la decisión en `specs/ai-log.md` (`AI-001` y `AI-002`).
- La rama de integración es `develop`; si no existe, se crea desde `main` antes
  del primer PR que la requiera.
- Tras editar agentes o configuración de opencode, hay que reiniciar la sesión
  para que los cambios se carguen.

## 12. Definición de terminado

Una tarea está terminada cuando:

1. El issue está resuelto y sus `AC-*` verificados.
2. Los cambios están en un PR fusionado a `develop`; `main` se actualiza solo
   con aprobación del usuario.
3. Lint, typecheck y pruebas pasan en la rama fusionada.
4. `specs/ai-log.md` tiene la entrada completa.
5. `CHANGELOG.md` refleja el cambio visible.
6. No quedan preguntas abiertas sin issue ni secretos en el repositorio.
