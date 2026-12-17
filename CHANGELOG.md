# Changelog

Todos los cambios relevantes se documentan aquí. El formato sigue
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa
versionado semántico cuando existan releases.

## [Unreleased]

### Added

- Gobernanza del proyecto en `AGENTS.md`: flujo issue > rama > commits > PR >
  revisión > merge, ramas desde `develop`, merge commit, autores de commits de
  agente, CI, puertas de calidad y registro obligatorio en `specs/ai-log.md`.
- Seis subagentes de opencode en `.opencode/agents/`: `requisitos`, `diseno`,
  `codigo`, `pruebas`, `revisor` y `documentacion`.
- Skill `analisis-financiero` en `.opencode/skills/` para explicar el resumen
  mensual con el MCP de solo lectura.
- Especificación de producto en `specs/outcome.md`: problema, alcance MVP,
  Versión 2, historias, decisiones y supuestos.
- Reglas de negocio en `specs/business-rules.md`: reparto por mayor residuo,
  sobregiro, arrastre firmado, deuda por categoría, cierre manual, inmutabilidad,
  IA de solo lectura y casos límite.
- Arquitectura en `specs/architecture.md`: capas, stack, flujos, MCP, seguridad,
  pruebas, CI, operación y ADR.
- Contrato REST en `specs/api.md`: autenticación, categorías, ingresos, gastos,
  meses, dashboard, MCP, errores y ejemplos.
- Modelo de datos en `specs/data-model.md`: ERD, tablas, constraints, índices,
  invariantes, transacciones y migraciones.
- Criterios de aceptación en `specs/acceptance-criteria.md` con criterios MVP,
  Versión 2 y matriz de trazabilidad a reglas `BR-*`.
- Workflow de GitHub Actions en `.github/workflows/ci.yml` para lint, typecheck y
  pruebas cuando exista `package.json`.
- Registro de tareas en `specs/ai-log.md` (`AI-001`, `AI-002` y `AI-003`).
- README con alcance, stack, arquitectura, reglas, flujo, subagentes y variables
  de entorno.
- Base ejecutable del MVP: Nuxt 4 + TypeScript, Nuxt UI + Tailwind, SQLite con
  Drizzle, migración inicial de siete tablas, scripts de calidad, utilidades de
  fechas/dinero y prueba de humo de base de datos.
- Autenticación del MVP: registro, login, logout y sesión con cookie `HttpOnly`,
  hash bcrypt, secreto JWT obligatorio de al menos 32 bytes, categorías
  iniciales 50/30/20, pantallas de acceso y pruebas de API.
- Categorías y porcentajes editables: consulta y actualización atómica de las
  tres categorías propias, validación de suma exacta de 100%, pantalla de
  configuración con indicador de suma y pruebas de no recálculo.
- Ingresos del MVP: alta, consulta, edición y eliminación en meses abiertos con
  reparto automático por mayor residuo, asignaciones guardadas con sus
  porcentajes, validación de fechas y pantalla `/incomes`.
- Gastos del MVP: alta, consulta, edición, cambio de categoría y eliminación en
  meses abiertos, con sobregiro permitido sin afectar a otras categorías,
  bloqueo de meses cerrados y pantalla `/expenses`.
- API HTTP de meses: listado autenticado con límite configurable, detalle por mes
  y cierre manual con JSON y confirmación explícita, usando el servicio transaccional.
- Pantalla `/months` y enlace de navegación para consultar estados mensuales,
  revisar balances de cierres y confirmar cierres manuales.
- Dashboard mensual: API y pantalla autenticadas con asignado, gastado,
  disponible, deuda y sobrante por categoría y totales, arrastre del último
  cierre y bloqueo de meses anteriores pendientes.
- Servidor MCP local de solo lectura con la herramienta `get_month_summary`.
- Cobertura UI de categorías con suma exacta 100% y bloqueo de porcentajes inválidos.

### Changed

- El MVP usa cierre **manual** con confirmación y orden cronológico; el cierre
  automático pasó a Versión 2.
- El mes cerrado es **inmutable** en el MVP; la reapertura, la cascada y los
  cierres provisionales pasaron a Versión 2.
- Cambiar porcentajes solo afecta **ingresos nuevos**; ya no recalcula ingresos
  existentes ni meses abiertos.
- El rate limit de login y `month_events` pasaron a Versión 2.
- El flujo Git usa `develop` como integración, PR hacia `develop` y merge commit;
  `main` solo la fusiona el usuario.
- `GET /api/months/:month` devuelve el estado del usuario autenticado sin revelar
  si otros usuarios tienen movimientos o cierres en ese mes.
- El repositorio pasa a ser público; se prohíben secretos y datos personales.
- La IA se especifica como servidor MCP local `stdio` de solo lectura con la
  herramienta `get_month_summary`.
- README actualizado con el estado real del MVP, estructura del repositorio,
  puesta en marcha, comandos de calidad y flujo de demostración paso a paso,
  incluido cómo obtener `FINANZAS_USER_ID` para el MCP local.

### Notes

- Fase 0 completada. La base de código ya existe; el CI ejecuta lint, typecheck
  y pruebas cuando `package.json` está presente.
- El historial de `main` se reescribió para usar `Finanzas Agent` como autor y
  committer, sin el correo personal.
- El repositorio es público; `main` se publicó con `--force-with-lease` antes de
  cambiar la visibilidad.
- La rama de integración es `develop`, creada desde `main`.
- Se conserva `specs/architecture-original.png` sin cambios.
