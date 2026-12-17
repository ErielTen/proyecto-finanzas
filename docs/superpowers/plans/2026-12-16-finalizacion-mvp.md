# Finalización MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Completar los faltantes reales del MVP: servidor MCP de solo lectura, cobertura UI de categorías y documentación de demostración.

**Architecture:** El MCP será un proceso Node local con transporte stdio. Validará FINANZAS_USER_ID, abrirá SQLite readonly y expondrá únicamente get_month_summary. Reutilizará getDashboard para asegurar igualdad con REST. La prueba UI montará la página de categorías y verificará el indicador 10000 bp y el bloqueo de sumas inválidas.

**Tech Stack:** Nuxt 4, TypeScript, Node stdio, better-sqlite3, @modelcontextprotocol/sdk, Zod, Vitest, Vue Test Utils.

## Global Constraints

- No implementar reapertura, cascada, cierre automático, month_events, rate limit ni cierres provisionales.
- MCP sin escritura, SQL libre, red o acceso a archivos.
- Dinero en centavos; porcentajes en puntos base.
- Usuario aislado por FINANZAS_USER_ID.
- No secretos ni datos personales en logs o documentación.

---

### Task 1: Prueba UI de categorías AC-UI-01

**Files:**
- Create: `tests/ui/categories.test.ts`
- Modify: `app/pages/categories.vue`

- [ ] Step 1: Escribir prueba de tres categorías, suma exacta e impedimento de guardar 99.99%.
- [ ] Step 2: Ejecutar `npx vitest run --config vitest.ui.config.ts tests/ui/categories.test.ts` y verificar RED.
- [ ] Step 3: Implementar estados mínimos de formulario si no existen.
- [ ] Step 4: Ejecutar prueba y verificar GREEN.
- [ ] Step 5: Commit en rama `feat/10-documentacion-mvp` o rama propia por issue.

### Task 2: Servidor MCP readonly

**Files:**
- Create: `mcp/index.ts`
- Create: `mcp/dashboard.ts` or reuse server service
- Create: `tests/mcp/server.test.ts`
- Modify: `package.json`
- Modify: `README.md`

- [ ] Step 1: Escribir prueba que exija una sola herramienta y ausencia de herramientas de escritura.
- [ ] Step 2: Ejecutar `npx vitest run tests/mcp/server.test.ts` y verificar RED.
- [ ] Step 3: Implementar configuración stdio y tool get_month_summary.
- [ ] Step 4: Validar FINANZAS_USER_ID, mes y conexión readonly.
- [ ] Step 5: Ejecutar prueba focalizada y suite MCP.
- [ ] Step 6: Commit en rama `feat/2-mcp-readonly`.

### Task 3: Integración MCP/dashboard

**Files:**
- Create: `tests/mcp/dashboard.test.ts`
- Modify: `mcp/dashboard.ts`

- [ ] Step 1: Escribir prueba con usuario A/B y comparar get_month_summary con getDashboard.
- [ ] Step 2: Ejecutar prueba focalizada y verificar RED si falta integración.
- [ ] Step 3: Reutilizar getDashboard y filtros por usuario.
- [ ] Step 4: Ejecutar pruebas MCP y API.
- [ ] Step 5: Commit.

### Task 4: Documentación final MVP

**Files:**
- Modify: `README.md`
- Modify: `CHANGELOG.md`
- Modify: `specs/ai-log.md`

- [ ] Step 1: Agregar instalación, variables por nombre, migración, app, demo, MCP stdio y datos ficticios.
- [ ] Step 2: Verificar que Versión 2 permanece explícitamente fuera del MVP.
- [ ] Step 3: Ejecutar lint/typecheck/test/build.
- [ ] Step 4: Commit y PR issue #10.

### Task 5: Integración y PR final

- [ ] Step 1: Crear PR hacia develop por issue #2 y issue #10.
- [ ] Step 2: Ejecutar revisión y CI.
- [ ] Step 3: Fusionar PR a develop con merge commit.
- [ ] Step 4: Cerrar issues #2 y #10 tras CRITERIOS automáticos.
- [ ] Step 5: Crear PR develop -> main y entregarlo al usuario; no fusionar main.
