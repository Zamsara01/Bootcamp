# Insumo 2 — Requisitos funcionales y flujo

*Fuente: secciones 2 y 5 de la guía. Los criterios de aceptación son **Propuesta** del equipo, redactados para que el jurado pueda probarlos sin ayuda.*

## 1. Los ocho componentes obligatorios

| # | Componente | Problema que ataca | Qué debe hacer | Criterio de aceptación (propuesta) |
| --- | --- | --- | --- | --- |
| 1 | Catálogo | Inventario 284 vs 127 (INV-01) | Búsqueda por marca, línea y año; 12 referencias con precio y existencias | Las 12 referencias aparecen y se filtran por los tres campos |
| 2 | Solicitud | Ventas sin canal | Exige tipo de cliente, canal y aceptación de la Ley 1581 | No se puede enviar con un campo obligatorio vacío |
| 3 | Respuesta automática | Cuatro horas de espera | Si hay existencias, precio y vigencia en segundos | Una cotización con existencias recibe correo con precio en segundos y queda la hora de respuesta en la base |
| 4 | Asesor con IA | Casos sin existencias | La IA clasifica urgencia y redacta borrador; el asesor confirma | La cotización llega a la bandeja con urgencia y borrador, sin precio fijado por la IA |
| 5 | Cierre | 52 de 96 sin motivo | Ganada o perdida con motivo; descuenta existencias | No se puede cerrar sin motivo; al ganar baja el stock |
| 6 | Tablero | Sin línea base ni metas | Power BI de dos páginas: línea base y KPI vs meta | El tiempo de respuesta cambia al actualizar tras una cotización nueva |
| 7 | Seguridad y nube | Datos y claves expuestos | Ocho controles con evidencia y decisiones de nube | Los ocho controles tienen evidencia; la página de nube existe |
| 8 | Relacionamiento | Sin seguimiento ni campañas | Seguimiento, campañas, base de conocimiento y cartera | Ver Insumo 5 |

## 2. Flujo de extremo a extremo (ruta de referencia)

1. **Pantallas (AppSheet):** una vista por rol (cliente, asesor, gerencia). Al crear una cotización, un bot llama al webhook de Make.
2. **Base de datos (Google Sheets):** una pestaña por tabla: referencias, cotizaciones, histórico, usuarios y metas.
3. **Automatización (Make):** un router separa según haya existencias.
   - **Rama A, con existencias:** calcula el precio según el tipo de cliente, define la vigencia, registra la hora de respuesta en la base y envía correo al cliente.
   - **Rama B, sin existencias:** Gemini define urgencia y redacta un borrador. **Nunca fija el precio ni cierra la venta.** Deja la cotización en la bandeja del asesor y avisa por correo.
4. **Bandeja del asesor:** confirma el precio, envía la respuesta y cierra con motivo; la venta descuenta existencias.
5. **Tablero (Power BI Desktop):** conecta a Google Sheets y se actualiza a mano.

Si usan otra herramienta (HTML, Java, Lovable), cada componente sigue necesitando una herramienta clara y no debe sobrar nada.

## 3. Seguimiento automático (Make)

- Revisa la hoja **cada 15 minutos**; para la prueba del jurado, cada **2 minutos**.
- Recordatorio a las 24 horas.
- Oferta si se perdió por precio.
- Encuesta si se ganó.
- Máximo dos mensajes, con baja y autorización separada sin marcar (ver Insumo 3).

## 4. Reglas de negocio

- El precio depende del **tipo de cliente** y tiene **vigencia**.
- Solo gerencia cambia precios.
- Ninguna regla ni oferta vende por debajo del costo más el margen mínimo.
- Gemini solo recibe datos del expediente y responde desde la base de conocimiento.

## 5. Preguntas abiertas

- ¿Qué define cada tipo de cliente y qué descuento aplica? La guía menciona segmentos (taller recurrente y a crédito; particular de una compra).
- ¿Cuánto dura la vigencia de la cotización?
- ¿Qué cuenta como "con existencias": al menos una unidad o la cantidad pedida?
