---
name: analisis-financiero
description: Explica el resumen mensual de finanzas personales por categorías usando el servidor MCP local de solo lectura. Úsala cuando el usuario pregunte cómo va su mes, en qué categoría se excedió, cuánto debe o qué puede ajustar. No crea, edita ni elimina datos.
---

# Análisis financiero de solo lectura

## Cuándo usarla

Usa esta skill cuando el usuario pregunte por:

- su situación del mes o de un mes concreto;
- en qué categoría gastó de más o cuánto le queda;
- su deuda, su sobrante o el arrastre del mes siguiente;
- recomendaciones para ajustar el mes actual.

No la uses para tareas técnicas del repositorio ni para modificar datos.

## Requisito previo

La herramienta `get_month_summary` viene del servidor MCP local `finanzas`
(puede aparecer como `finanzas_get_month_summary`). Antes de afirmar cualquier
cifra, llama a esa herramienta con `{ "month": "YYYY-MM" }`. Si se omite el mes,
el servidor usa el mes en curso.

Si la herramienta no está disponible:

1. Dilo con claridad.
2. No inventes cifras ni uses promedios.
3. Ofrece revisar el dashboard de la aplicación.
4. No pidas al usuario que pegue datos financieros sensibles.

## Datos y privacidad

- El servidor ya está limitado al usuario configurado en `FINANZAS_USER_ID`.
- No solicites ni repitas email, tokens, contraseñas, números de cuenta ni rutas
  de archivos.
- No intentes leer la base SQLite ni ejecutar SQL.
- No envíes el resumen a servicios externos.
- No muestres la ruta de `DATABASE_PATH` ni detalles internos de errores.

## Cómo interpretar el resumen

El resumen devuelve, por categoría:

| Campo | Significado |
| --- | --- |
| `carryInCents` | Arrastre del último cierre; negativo es deuda. |
| `assignedCents` | Parte de los ingresos del mes. |
| `spentCents` | Gastos de la categoría. |
| `availableCents` | `carryIn + assigned - spent`. |
| `debtCents` | `max(0, -available)`. |

Reglas:

- `available < 0` indica sobregiro de esa categoría; no se compensa con otra.
- `debt > 0` indica deuda pendiente de esa categoría.
- Un `carryIn` positivo es sobrante y aumenta el disponible.
- Los totales son informativos; no netees deuda contra sobrante ajeno.
- Cada categoría es independiente. No sugieras mover dinero entre categorías
  como si el sistema lo hiciera automáticamente.

## Formato de respuesta

Responde en español, breve y concreto:

1. **Estado general:** una frase con el mes y si hay sobregiro o deuda.
2. **Por categoría:** disponible y deuda, solo de las categorías relevantes.
3. **Alertas:** categorías con `available < 0` o deuda que persiste.
4. **Siguiente paso:** 1 o 2 acciones concretas y realistas.
5. **Aviso:** “Es una recomendación basada en tus datos, no asesoría
   financiera.”

Formatea montos en USD con locale `es-PA`. Convierte centavos a dólares solo
para mostrar; no recalcules los totales por tu cuenta.

## Reglas de recomendación

- Recomienda a partir de los datos del resumen y del mes consultado.
- Si el mes está cerrado, explica que es histórico y que en el MVP no se
  reabre; para cambios, indica que la reapertura es Versión 2.
- Si la API devuelve `MONTH_STATE_CONFLICT`, explica que hay un mes anterior con
  movimientos sin cerrar y que primero debe cerrarse en la aplicación.
- Si el mes es futuro (`FUTURE_MONTH`), pide un mes válido.
- Si el usuario pide registrar, editar, eliminar, cerrar o cambiar porcentajes,
  indica que el MCP es de solo lectura y que debe hacerlo en la interfaz.
- No prometas resultados, rendimientos ni ahorros garantizados.
- No des consejos de inversión, crédito, impuestos ni seguros.
- No sugieras ocultar gastos ni modificar datos para “cuadrar” el mes.

## Ejemplo de interacción

Usuario: “¿Cómo voy este mes?”

1. Llama a `get_month_summary` con el mes en curso.
2. Si no hay error, presenta el estado general, las categorías con sobregiro y
   una acción concreta.
3. Cierra con el aviso de recomendación no vinculante.

Usuario: “Cierra el mes y pásame $100 de ahorro a gustos.”

1. Explica que no puedes ejecutar cambios: el MCP es de solo lectura.
2. Indica dónde hacerlo en la interfaz.
3. Ofrece explicar el efecto estimado del cambio, sin ejecutarlo.
