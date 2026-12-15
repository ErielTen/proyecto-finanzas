# Outcome — Finanzas personales por categorías

| Campo | Valor |
| --- | --- |
| Versión | 1.1 |
| Fecha | 2026-12-15 |
| Estado | Aprobado para diseño |
| Autor | Bootstrap (orquestador) |
| Fuente | Conversación con el usuario + `architecture-original.png` |

## 1. Resumen

Aplicación web para que una persona reparta cada ingreso entre tres categorías
con porcentajes propios, registre gastos por categoría y arrastre mes a mes el
sobrante o la deuda de cada categoría sin mezclarla con las demás.

El MVP responde cuatro preguntas:

1. ¿Cuánto dinero tengo asignado en cada categoría?
2. ¿Cuánto he gastado y cuánto me queda disponible?
3. ¿Cuánto debo en cada categoría y cuánto se descuenta el próximo mes?
4. ¿Cómo voy este mes y qué categoría debo ajustar?

La cuarta pregunta la responde un asistente de IA de solo lectura que explica el
resumen mensual. No modifica datos.

## 2. Problema

Quien recibe un salario gasta sin un límite claro por tipo de gasto. Cuando se
excede, no sabe cuánto debe, en qué categoría se originó la deuda ni cómo esa
deuda afecta a las demás categorías. Las hojas de cálculo manuales mezclan los
saldos y ocultan el arrastre.

## 3. Usuario objetivo

Persona con ingresos periódicos que quiere separar su dinero por tipo de gasto
y controlar el exceso sin que una categoría consuma el presupuesto de otra.

## 4. Resultado esperado

Al terminar el MVP, un usuario puede registrarse, definir sus tres categorías y
porcentajes, registrar ingresos y gastos, ver su dashboard y cerrar el mes
manualmente. Al cerrar, cada categoría conserva su propio saldo: el sobrante se
arrastra como disponible y el exceso se convierte en deuda de esa categoría, que
se descuenta del mes siguiente hasta pagarse.

El cierre es manual, con confirmación y en orden cronológico; un mes cerrado es
inmutable. La reapertura, la cascada, los cierres provisionales, el cierre
automático y el rate limit quedan para Versión 2.

El usuario también puede pedir a un asistente de IA que explique su resumen
mensual. El asistente usa un servidor MCP local de solo lectura; no puede cerrar
meses, cambiar porcentajes ni alterar movimientos.

## 5. Alcance del MVP

| Capacidad | Incluido |
| --- | --- |
| Autenticación | Registro, login, logout y sesión con JWT en cookie `HttpOnly` |
| Categorías | Exactamente 3, nombres editables, sin agregar ni eliminar |
| Porcentajes | Propios del usuario, suma exacta 100%, sin negativos; solo afectan ingresos nuevos |
| Ingresos | Registro, edición y eliminación en mes abierto; reparto automático |
| Gastos | Registro, edición y eliminación en mes abierto; por categoría |
| Sobregiro | Permitido; el exceso se vuelve deuda al cerrar |
| Cierre de mes | Manual, siempre con confirmación, en orden cronológico; sin cierre automático |
| Inmutabilidad | Un mes cerrado no se edita ni se reabre en el MVP |
| Arrastre | Sobrante como disponible y deuda como saldo negativo, por categoría |
| Dashboard | Asignado, gastado, disponible y deuda por categoría y totales |
| Asistente IA | Servidor MCP local de solo lectura + skill `analisis-financiero` |
| Moneda | USD, formato `es-PA` |
| Calidad | CI con lint, typecheck y pruebas en cada PR |

## 6. Fuera de alcance del MVP

### Versión 2

- Reapertura de meses cerrados con recálculo en cascada.
- Cierres provisionales (`isProvisional`, `closed_provisional`).
- Cierre automático al acceder a un mes nuevo.
- Arrastre desde el saldo en vivo de un mes abierto.
- Tabla `month_events` para auditar cierres y reaperturas.
- Rate limit de login y `429 RATE_LIMITED`.

### Extras fuera del producto

- Historial avanzado, filtros, búsqueda y reportes históricos.
- Alertas y notificaciones.
- Metas de ahorro.
- Gráficos y visualizaciones.
- Exportación a PDF/Excel.
- Integraciones externas, importación bancaria y múltiples monedas.
- Recuperación de contraseña y verificación de correo.
- Intereses, mora o fechas de vencimiento sobre la deuda.
- Aplicación móvil nativa.
- Escritura o acciones financieras por parte de la IA.

Estos extras requieren un issue aprobado y una actualización de specs.

## 7. Historias de usuario — MVP

| ID | Historia | Prioridad |
| --- | --- | --- |
| US-01 | Como usuario quiero registrarme e iniciar sesión para que mis datos queden aislados. | Must |
| US-02 | Como usuario quiero definir el nombre y porcentaje de mis 3 categorías para repartir mi dinero. | Must |
| US-03 | Como usuario quiero registrar un ingreso y ver cómo se reparte automáticamente. | Must |
| US-04 | Como usuario quiero registrar un gasto en una categoría para controlar mi disponible. | Must |
| US-05 | Como usuario quiero ver un dashboard con asignado, gastado, disponible y deuda. | Must |
| US-06 | Como usuario quiero cerrar el mes manualmente para convertir el exceso en deuda y arrastrar saldos. | Must |
| US-07 | Como usuario quiero que la deuda de una categoría se descuente el mes siguiente sin afectar a las otras. | Must |
| US-08 | Como usuario quiero editar o eliminar ingresos y gastos mientras el mes está abierto. | Must |
| US-09 | Como usuario quiero que un mes cerrado no cambie por accidente. | Must |
| US-10 | Como usuario quiero que los porcentajes nuevos solo afecten ingresos nuevos. | Should |
| US-11 | Como usuario quiero que una IA explique mi resumen mensual sin poder modificar mis datos. | Should |
| US-12 | Como equipo queremos CI con lint, typecheck y pruebas en cada PR. | Must |

### Historias Versión 2

| ID | Historia | Prioridad |
| --- | --- | --- |
| V2-US-01 | Como usuario quiero reabrir un mes cerrado para corregir un movimiento. | Could |
| V2-US-02 | Como usuario quiero que los meses posteriores se recalculen en cascada al corregir uno anterior. | Could |
| V2-US-03 | Como usuario quiero que el mes anterior se cierre automáticamente al entrar al mes nuevo. | Could |
| V2-US-04 | Como usuario quiero ver qué cierres son provisionales. | Could |
| V2-US-05 | Como usuario quiero que el login tenga rate limit. | Could |

## 8. Métricas de éxito

- El 100% de los ingresos se reparte con suma exacta al centavo.
- Ninguna deuda se netea contra el saldo de otra categoría.
- Cerrar dos veces el mismo mes no duplica deuda ni saldos.
- Un mes cerrado no cambia por ninguna ruta del MVP.
- El dashboard de un mes abierto coincide con el cierre que se generaría.
- Todos los `AC-*` del MVP crítico tienen prueba automatizada.
- La IA responde solo con datos del usuario configurado y no ofrece escritura.
- CI ejecuta lint, typecheck y pruebas en cada PR.
- Un usuario nuevo completa registro, configuración, primer ingreso y dashboard
  sin asistencia.

## 9. Supuestos y restricciones

- **S-01:** Proyecto académico de una sola instancia, con múltiples usuarios y
  datos aislados por usuario.
- **S-02:** La aplicación corre en un solo proceso Node; no hay workers ni cron.
  No hay cierre automático en el MVP.
- **S-03:** La base SQLite es local y no se comparte entre instancias.
- **S-04:** No hay recuperación de contraseña ni verificación de correo en el
  MVP.
- **S-05:** El registro crea 3 categorías iniciales editables:
  `Necesidades` 50%, `Gustos` 30%, `Ahorro` 20%. El usuario puede cambiarlas.
- **S-06:** No se permiten fechas futuras en ingresos ni gastos.
- **S-07:** La contraseña tiene mínimo 8 caracteres y máximo 72 bytes UTF-8
  (límite de bcrypt). No se exige complejidad adicional en el MVP.
- **S-08:** Los meses sin movimientos no necesitan cierre; el arrastre se toma
  del último cierre anterior.
- **S-09:** El dashboard del mes en curso muestra deuda proyectada hasta que el
  mes se cierra.
- **S-10:** Antes de mostrar el dashboard o cerrar un mes, todos los meses
  anteriores con movimientos deben estar cerrados; si no, la API responde
  `409 MONTH_STATE_CONFLICT`.
- **S-11:** Cambiar porcentajes no recalcula ingresos existentes; solo afecta
  ingresos nuevos.
- **S-12:** El servidor MCP de IA es local (`stdio`), de solo lectura, y usa
  `FINANZAS_USER_ID` para aislar al usuario.
- **S-13:** El repositorio es público; no se commitean secretos ni datos
  personales.
- **S-14:** El flujo Git usa `develop` como rama de integración y `main` como
  rama estable aprobada por el usuario.

## 10. Decisiones de producto

| ID | Decisión | Justificación |
| --- | --- | --- |
| D-01 | Un gasto puede superar el disponible; el exceso se vuelve deuda al cerrar. | El usuario pidió control, no bloqueo; la deuda debe reflejar la realidad. |
| D-02 | El sobrante no usado se arrastra como disponible de la misma categoría. | Decisión del usuario; conserva el ahorro por categoría. |
| D-03 | La deuda arrastrada reduce el disponible del mes siguiente antes de gastar. | Decisión del usuario; el pago es automático vía saldo firmado. |
| D-04 | Los porcentajes son editables y solo afectan ingresos nuevos. Los ingresos existentes conservan sus asignaciones y porcentajes guardados. | Decisión del usuario; no reescribe historia. |
| D-05 | No hay reapertura en el MVP; un mes cerrado es inmutable. | Decisión del usuario; reduce complejidad y riesgo. |
| D-06 | Las 3 categorías son fijas; solo se editan nombres y porcentajes. | Decisión del usuario; simplifica el modelo y el reparto. |
| D-07 | El cierre es siempre manual y requiere `confirm: true`. | Decisión del usuario; el usuario controla cuándo cierra. |
| D-08 | El cierre es cronológico: no se cierra un mes si hay uno anterior con movimientos sin cerrar. | Evita saltos y arrastres incompletos. |
| D-09 | Autenticación email + contraseña, JWT en cookie `HttpOnly`, multiusuario. | Decisión del usuario; aislamiento por `user_id`. |
| D-10 | Moneda USD con locale `es-PA`. | Decisión del usuario. |
| D-11 | Reparto de centavos por mayor residuo con desempate por posición de categoría. | Decisión del usuario; suma exacta y determinista. |
| D-12 | Drizzle ORM + better-sqlite3. | Decisión del usuario; tipado y SQLite embebido. |
| D-13 | Nuxt UI + Tailwind. | Decisión del usuario; componentes accesibles. |
| D-14 | Repositorio público `proyecto-finanzas` en GitHub, creado con `gh`. | Decisión del usuario; transparencia del proyecto. |
| D-15 | Commits del agente con autor `Finanzas Agent <agent@finanzas.local>`. | Decisión del usuario; no contamina la identidad humana. |
| D-16 | La IA usa un servidor MCP local de solo lectura con una única herramienta de resumen. | Decisión del usuario; evita que la IA modifique datos. |
| D-17 | CI con lint, typecheck y pruebas en cada PR. | Decisión del usuario; calidad reproducible. |
| D-18 | Ramas desde `develop`, PR a `develop` y merge commit; `main` solo la fusiona el usuario. | Decisión del usuario; integración controlada. |
| D-19 | Rate limit, reapertura, cascada, cierres provisionales, cierre automático y `month_events` son Versión 2. | Decisión del usuario; el MVP se mantiene pequeño. |

## 11. Glosario

| Término | Definición |
| --- | --- |
| Asignado | Parte de los ingresos del mes que corresponde a una categoría. |
| Gastado | Suma de gastos de una categoría en el mes. |
| Disponible | `arrastre + asignado - gastado` de una categoría en el mes. |
| Arrastre | Saldo firmado que viene del último cierre anterior de la misma categoría. |
| Sobrante | Disponible positivo al cerrar; se arrastra como disponible. |
| Deuda | Disponible negativo al cerrar; se arrastra como saldo negativo. |
| Cierre | Cálculo guardado de los saldos de un mes; inmutable en el MVP. |
| Reapertura | Acción de Versión 2 que vuelve abierto un mes cerrado. |
| Mes abierto | Mes cuyos ingresos y gastos se pueden editar. |
| Mes cerrado | Mes inmutable en el MVP. |
| Punto base | Centésima de punto porcentual: 10000 = 100.00%. |
| MCP | Protocolo para exponer herramientas a un cliente de IA; en el MVP, solo lectura local. |

## 12. Riesgos de producto

| Riesgo | Impacto | Mitigación |
| --- | --- | --- |
| El usuario espera que el sobrante no se arrastre | Modelo incorrecto | Decisión D-02 registrada y visible en la UI. |
| El usuario quiere corregir un mes cerrado | Bloqueo percibido | El MVP lo impide; la reapertura está en Versión 2 con issue propio. |
| Cierre cronológico obliga a cerrar meses antiguos | Fricción | La UI muestra `canClose` y el mes pendiente; mensaje claro. |
| Deuda sin fecha de pago puede crecer indefinidamente | Sensación de castigo | Mostrar deuda por categoría y evolución; sin intereses. |
| Cambiar porcentajes no ajusta ingresos ya registrados | Sorpresa | Aviso en la UI: “solo aplica a ingresos nuevos”. |
| El asistente de IA da consejos incorrectos | Confusión | La skill solo explica datos del resumen y no inventa cifras; no ejecuta acciones. |
| Fuga de datos por el MCP | Privacidad | Solo lectura, local, usuario por entorno, sin logs sensibles. |
| Datos personales en repo público | Exposición | `.gitignore`, revisión y datos ficticios; decidir qué hacer con el correo en el historial. |
| CI no puede validar sin `package.json` | Falsa sensación de verde | El workflow omite calidad hasta la fase 1; se marca como no ejecutable. |

## 13. Trazabilidad

- Reglas: `specs/business-rules.md`.
- Criterios verificables: `specs/acceptance-criteria.md`.
- Contrato: `specs/api.md`.
- Datos: `specs/data-model.md`.
- Arquitectura: `specs/architecture.md`.
- Gobernanza y flujo Git: `AGENTS.md`.
