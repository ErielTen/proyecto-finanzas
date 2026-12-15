# Changelog

Todos los cambios relevantes se documentan aquí. El formato sigue
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa
versionado semántico cuando existan releases.

## [Unreleased]

### Added

- Gobernanza del proyecto en `AGENTS.md`: flujo issue > rama > commits > PR >
  revisión > merge, autores de commits de agente, puertas de calidad y registro
  obligatorio en `specs/ai-log.md`.
- Seis subagentes de opencode en `.opencode/agents/`: `requisitos`, `diseno`,
  `codigo`, `pruebas`, `revisor` y `documentacion`.
- Especificación de producto en `specs/outcome.md`: problema, alcance, historias,
  decisiones y supuestos.
- Reglas de negocio en `specs/business-rules.md`: reparto por mayor residuo,
  sobregiro, arrastre firmado, deuda por categoría, cierres, reapertura y casos
  límite.
- Arquitectura en `specs/architecture.md`: capas, stack, flujos, seguridad,
  pruebas, operación y ADR.
- Contrato REST en `specs/api.md`: autenticación, categorías, ingresos, gastos,
  meses, dashboard, errores y ejemplos.
- Modelo de datos en `specs/data-model.md`: ERD, tablas, constraints, índices,
  invariantes, transacciones y migraciones.
- Criterios de aceptación en `specs/acceptance-criteria.md` con matriz de
  trazabilidad a reglas `BR-*`.
- Registro inicial de tareas en `specs/ai-log.md` (`AI-001`).
- README con alcance, stack, documentación, flujo y estado del proyecto.

### Notes

- Fase 0: no hay código de aplicación, `package.json`, base de datos ni pruebas
  ejecutables.
- No se creó commit ni repositorio remoto en esta tarea, por decisión del
  usuario.
- Se conserva `specs/architecture-original.png` sin cambios.
