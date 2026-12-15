# Outcome — Finanzas personales por categorías

| Campo | Valor |
| --- | --- |
| Versión | 1.0 |
| Fecha | 2026-12-15 |
| Estado | Aprobado para diseño |
| Autor | Bootstrap (orquestador) |
| Fuente | Conversación con el usuario + `architecture-original.png` |

## 1. Resumen

Aplicación web para que una persona reparta cada ingreso entre tres categorías
con porcentajes propios, registre gastos por categoría y arrastre mes a mes el
sobrante o la deuda de cada categoría sin mezclarla con las demás.

El producto responde tres preguntas en todo momento:

1. ¿Cuánto dinero tengo asignado en cada categoría?
2. ¿Cuánto he gastado y cuánto me queda disponible?
3. ¿Cuánto debo en cada categoría y cuánto se descuenta el próximo mes?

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
porcentajes, registrar ingresos y gastos, ver su dashboard y cerrar el mes. Al
cerrar, cada categoría conserva su propio saldo: el sobrante se arrastra como
disponible y el exceso se convierte en deuda de esa categoría, que se descuenta
del mes siguiente hasta pagarse. Reabrir un mes recalcula los meses posteriores
sin perder la trazabilidad.

## 5. Alcance del MVP

| Capacidad | Incluido |
| --- | --- |
| Autenticación | Registro, login, logout y sesión con JWT en cookie `HttpOnly` |
| Categorías | Exactamente 3, nombres editables, sin agregar ni eliminar |
| Porcentajes | Propios del usuario, suma exacta 100%, sin negativos |
| Ingresos | Registro, edición y eliminación en mes abierto; reparto automático |
| Gastos | Registro, edición y eliminación en mes abierto; por categoría |
| Sobregiro | Permitido; el exceso se vuelve deuda al cerrar |
| Cierre de mes | Manual con confirmación y automático al acceder a un mes nuevo |
| Arrastre | Sobrante como disponible y deuda como saldo negativo, por categoría |
| Dashboard | Asignado, gastado, disponible y deuda por categoría y totales |
| Reapertura | Con confirmación; recalcula los meses cerrados posteriores |
| Moneda | USD, formato `es-PA` |

## 6. Fuera de alcance

- Historial avanzado, filtros, búsqueda y reportes históricos.
- Alertas y notificaciones.
- Metas de ahorro.
- Gráficos y visualizaciones.
- Exportación a PDF/Excel.
- Integraciones externas, importación bancaria y múltiples monedas.
- Recuperación de contraseña y verificación de correo.
- Intereses, mora o fechas de vencimiento sobre la deuda.
- Aplicación móvil nativa.

Estos extras requieren un issue aprobado y una actualización de specs.

## 7. Historias de usuario

| ID | Historia | Prioridad |
| --- | --- | --- |
| US-01 | Como usuario quiero registrarme e iniciar sesión para que mis datos queden aislados. | Must |
| US-02 | Como usuario quiero definir el nombre y porcentaje de mis 3 categorías para repartir mi dinero. | Must |
| US-03 | Como usuario quiero registrar un ingreso y ver cómo se reparte automáticamente. | Must |
| US-04 | Como usuario quiero registrar un gasto en una categoría para controlar mi disponible. | Must |
| US-05 | Como usuario quiero ver un dashboard con asignado, gastado, disponible y deuda. | Must |
| US-06 | Como usuario quiero cerrar el mes para convertir el exceso en deuda y arrastrar saldos. | Must |
| US-07 | Como usuario quiero que la deuda de una categoría se descuente el mes siguiente sin afectar a las otras. | Must |
| US-08 | Como usuario quiero reabrir un mes cerrado para corregir un movimiento y recalcular los meses posteriores. | Must |
| US-09 | Como usuario quiero editar o eliminar ingresos y gastos mientras el mes está abierto. | Must |
| US-10 | Como usuario quiero que el mes anterior se cierre automáticamente al entrar al mes nuevo. | Should |
| US-11 | Como usuario quiero cambiar mis porcentajes y que se recalculen los ingresos del mes abierto. | Should |

## 8. Métricas de éxito

- El 100% de los ingresos se reparte con suma exacta al centavo.
- Ninguna deuda se netea contra el saldo de otra categoría.
- Cerrar dos veces el mismo mes no duplica deuda ni saldos.
- Reabrir un mes produce el mismo resultado que recalcular la cadena desde cero.
- Todos los `AC-*` críticos tienen prueba automatizada.
- Un usuario nuevo completa registro, configuración, primer ingreso y dashboard
  sin asistencia.

## 9. Supuestos y restricciones

- **S-01:** Proyecto académico de una sola instancia, con múltiples usuarios y
  datos aislados por usuario.
- **S-02:** La aplicación corre en un solo proceso Node; no hay workers ni cron.
  El cierre automático se ejecuta bajo demanda.
- **S-03:** La base SQLite es local y no se comparte entre instancias.
- **S-04:** No hay recuperación de contraseña ni verificación de correo en el
  MVP.
- **S-05:** El registro crea 3 categorías iniciales editables:
  `Necesidades` 50%, `Gustos` 30%, `Ahorro` 20%. El usuario puede cambiarlas.
- **S-06:** No se permiten fechas futuras en ingresos ni gastos.
- **S-07:** La contraseña tiene mínimo 8 caracteres y máximo 72 bytes UTF-8
  (límite de bcrypt). No se exige complejidad adicional en el MVP.
- **S-08:** Los meses sin movimientos no necesitan cierre; el arrastre se toma
  del último mes relevante anterior (cierre o saldo vivo).
- **S-09:** El dashboard del mes en curso muestra deuda proyectada hasta que el
  mes se cierra.

## 10. Decisiones de producto

| ID | Decisión | Justificación |
| --- | --- | --- |
| D-01 | Un gasto puede superar el disponible; el exceso se vuelve deuda al cerrar. | El usuario pidió control, no bloqueo; la deuda debe reflejar la realidad. |
| D-02 | El sobrante no usado se arrastra como disponible de la misma categoría. | Decisión del usuario; conserva el ahorro por categoría. |
| D-03 | La deuda arrastrada reduce el disponible del mes siguiente antes de gastar. | Decisión del usuario; el pago es automático vía saldo firmado. |
| D-04 | Los porcentajes son editables y, al guardarse, recalculan los ingresos de todos los meses abiertos. Los meses cerrados no cambian. | Decisión del usuario; permite corregir la configuración sin reescribir historia. |
| D-05 | Reabrir un mes lo deja abierto y recalcula automáticamente los cierres posteriores, que quedan provisionales hasta volver a cerrar. | Decisión del usuario; evita cierres manuales en cadena. |
| D-06 | Las 3 categorías son fijas; solo se editan nombres y porcentajes. | Decisión del usuario; simplifica el modelo y el reparto. |
| D-07 | El cierre puede ser manual (con confirmación) o automático al acceder a un mes nuevo. | Decisión del usuario; cubre cierre anticipado y olvido. |
| D-08 | Autenticación email + contraseña, JWT en cookie `HttpOnly`, multiusuario. | Decisión del usuario; aislamiento por `user_id`. |
| D-09 | Moneda USD con locale `es-PA`. | Decisión del usuario. |
| D-10 | Reparto de centavos por mayor residuo con desempate por posición de categoría. | Decisión del usuario; suma exacta y determinista. |
| D-11 | Drizzle ORM + better-sqlite3. | Decisión del usuario; tipado y SQLite embebido. |
| D-12 | Nuxt UI + Tailwind. | Decisión del usuario; componentes accesibles. |
| D-13 | Repositorio privado `proyecto-finanzas` en GitHub, creado con `gh` al primer commit. | Decisión del usuario. |
| D-14 | Commits del agente con autor `Finanzas Agent <agent@finanzas.local>`. | Decisión del usuario; no contamina la identidad humana. |
| D-15 | Esta fase no crea commits ni remoto; solo archivos. | Decisión del usuario. |

## 11. Glosario

| Término | Definición |
| --- | --- |
| Asignado | Parte de los ingresos del mes que corresponde a una categoría. |
| Gastado | Suma de gastos de una categoría en el mes. |
| Disponible | `arrastre + asignado - gastado` de una categoría en el mes. |
| Arrastre | Saldo firmado que viene del último mes relevante anterior de la misma categoría; si está abierto, se usa su saldo en vivo. |
| Sobrante | Disponible positivo al cerrar; se arrastra como disponible. |
| Deuda | Disponible negativo al cerrar; se arrastra como saldo negativo. |
| Cierre | Cálculo guardado de los saldos de un mes; inmutable salvo reapertura. |
| Reapertura | Acción de volver abierto un mes cerrado para corregirlo. |
| Mes abierto | Mes cuyos ingresos y gastos se pueden editar. |
| Mes cerrado | Mes inmutable salvo reapertura. |
| Punto base | Centésima de punto porcentual: 10000 = 100.00%. |

## 12. Riesgos de producto

| Riesgo | Impacto | Mitigación |
| --- | --- | --- |
| El usuario espera que el sobrante no se arrastre | Modelo incorrecto | Decisión D-02 registrada y visible en la UI. |
| Reabrir meses antiguos genera confusión por cierres provisionales | Saldos percibidos como inconsistentes | Mostrar estado `provisional` y recalcular al cerrar. |
| Deuda sin fecha de pago puede crecer indefinidamente | Sensación de castigo | Mostrar deuda por categoría y evolución; sin intereses. |
| Porcentajes recalculan el mes abierto y cambian el asignado ya visto | Sorpresa | Confirmación y aviso de recálculo antes de guardar. |
| Cierre automático depende de que el usuario entre | Mes sin cerrar | El cierre se ejecuta en la primera petición del mes nuevo. |

## 13. Trazabilidad

- Reglas: `specs/business-rules.md`.
- Criterios verificables: `specs/acceptance-criteria.md`.
- Contrato: `specs/api.md`.
- Datos: `specs/data-model.md`.
- Arquitectura: `specs/architecture.md`.
