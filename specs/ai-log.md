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
