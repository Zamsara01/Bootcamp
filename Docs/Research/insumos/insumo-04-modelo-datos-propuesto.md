# Insumo 4 — Modelo de datos propuesto

*La guía solo nombra cinco tablas (referencias, cotizaciones, histórico, usuarios y metas) y dice que los CSV del expediente se cargan en la hoja o base. **Todos los campos de este documento son Propuesta**: ajusten los nombres a las columnas reales de los CSV.*

## 1. Tablas de la guía

### referencias (12 registros)

| Campo | Tipo | Nota |
| --- | --- | --- |
| id\_referencia | texto | Clave |
| marca | texto | Filtro del catálogo |
| linea | texto | Filtro del catálogo |
| anio | número | Filtro del catálogo |
| precio\_venta | número | Lo cambia solo gerencia |
| costo | número | Oculto para cliente y asesor |
| existencias | número | Se descuenta al ganar la venta |

### cotizaciones

| Campo | Tipo | Nota |
| --- | --- | --- |
| id\_cotizacion | texto | Clave |
| fecha\_solicitud | fecha y hora | Para medir el tiempo de respuesta |
| id\_referencia | texto | Referencia pedida |
| cantidad | número | Para decidir si hay existencias |
| cliente\_nombre, cliente\_correo | texto | Correo del equipo en las pruebas |
| tipo\_cliente | lista | Define el precio |
| canal | lista | Obligatorio (meta: 100 % con canal) |
| autorizacion\_ley\_1581 | sí/no | Obligatorio |
| tiene\_existencias | sí/no | Lo calcula la regla |
| precio\_cotizado, vigencia\_hasta | número, fecha | En la rama A los fija la regla; en la rama B, el asesor |
| hora\_respuesta | fecha y hora | Se registra al responder; sirve para la mediana |
| respondida\_por | lista | Automática o asesor |
| urgencia, borrador\_ia | lista, texto | Salida de Gemini en la rama B |
| estado | lista | Nueva, en bandeja, respondida, ganada, perdida |
| motivo\_cierre | lista | Obligatorio al cerrar |
| creado\_por, modificado\_por, modificado\_en | texto, fecha | Control 6 de seguridad |

### historico

Cotizaciones pasadas del expediente (96 en la línea base). Es la fuente de la línea base: mediana de 4 h, cierre de 45,8 %, conversión por segmento. **No se mezcla con las cotizaciones nuevas**, para poder comparar.

### usuarios

| Campo | Nota |
| --- | --- |
| correo | Clave; usuarios de prueba |
| rol | cliente, asesor o gerencia |
| activo | Para el control de acceso |

### metas

| Campo | Nota |
| --- | --- |
| indicador | Uno por fila |
| linea\_base | Valor del expediente |
| meta | Valor objetivo |

## 2. Tablas adicionales para el componente 8 (propuesta)

| Tabla | Para qué | Campos mínimos |
| --- | --- | --- |
| seguimiento | Recordatorio a 24 h, oferta, encuesta, límite de dos mensajes | id\_cotizacion, autoriza\_seguimiento, mensajes\_enviados, baja, ultimo\_envio |
| campanas | Panel con ROAS | campana, inversion, ingresos, roas, codigo, decision (pausar o seguir) |
| base\_conocimiento | Preguntas y respuestas que usa Gemini | pregunta, respuesta, categoria |
| cartera | Tres segmentos con próxima recompra (solo gerencia) | cliente, segmento, ultima\_compra, proxima\_recompra |

## 3. Reglas calculadas

- **Existencias:** tiene\_existencias es verdadero si existencias ≥ cantidad (decisión a confirmar).
- **Tiempo de respuesta:** hora\_respuesta − fecha\_solicitud; el tablero usa la **mediana**, no el promedio.
- **Tasa de cierre:** ganadas / (ganadas + perdidas).
- **Descuento de existencias:** solo al cerrar como ganada.
- **Margen:** precio cotizado ≥ costo + margen mínimo, siempre.

## 4. Carga inicial de datos

1. Cargar los CSV del expediente en la hoja o base (Hito 1: las 12 referencias y el histórico se ven en el prototipo).
2. Crear un usuario de prueba por rol.
3. Guardar una copia de la hoja para la carpeta de entrega.

## 5. Preguntas abiertas

- ¿Qué columnas traen realmente los CSV del expediente?
- ¿La existencia se descuenta por unidad o por cantidad cotizada?
- ¿Cómo se llaman y qué precio tiene cada tipo de cliente?
