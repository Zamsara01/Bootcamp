# Insumo 1 — Contexto, alcance e indicadores

*Bootcamp 2 Carsystem 360 · Nivel intermedio · Fuente: guía del bootcamp (19 nov 2026). Lo marcado como **Propuesta** no está en la guía y es decisión del equipo.*

## 1. Problema

Carsystem tarda una **mediana de cuatro horas** en dar el precio al cliente y pierde **52 de 96 cotizaciones** (cierre de **45,8 %**, código de expediente COT-01). Además, el inventario registrado no coincide con el físico (**284 frente a 127 unidades**, INV-01) y muchas ventas no tienen canal registrado.

## 2. Objetivo único

**Reducir el tiempo de respuesta en la venta.** Con existencias, el precio llega en segundos; el asesor solo atiende lo demás.

## 3. Qué es y qué no es

**Es:** un prototipo funcional al 100 %, construido en seis horas, con datos, automatización con IA, analítica, seguridad y relacionamiento con el cliente. Cada botón ejecuta una acción real, los datos vienen de la hoja o base del prototipo, las reglas se aplican solas y el jurado puede recorrer el flujo sin que nadie toque los datos por detrás.

**No es:** un producto en producción. Quedan fuera de alcance: servidor o despliegue de producción, dominio propio, reserva de inventario, chatbots, comercio electrónico en plataformas y video. Las mesas que quieran un MVP con API y base de datos propias van al nivel alto.

## 4. Actores

| Rol | Qué hace en el sistema |
| --- | --- |
| Cliente | Hace la solicitud y recibe el precio y la vigencia. No ve costos. |
| Asesor | Atiende la bandeja de cotizaciones sin existencias, confirma precio, envía la respuesta y cierra con motivo. |
| Gerencia | Cambia precios, ve el tablero y la cartera. |
| Jurado | Prueba el flujo con usuarios de prueba y verifica dos controles de seguridad. |

## 5. Indicadores con línea base y meta

| # | Indicador | Línea base | Meta |
| --- | --- | --- | --- |
| 1 | Tiempo de respuesta (mediana, con MEDIAN) | 4 h | Menor |
| 2 | Respuestas automáticas | 0 % | La que fije la mesa |
| 3 | Tasa de cierre | 45,8 % | Igual o mayor |
| 4 | Cotizaciones con canal | Histórico | 100 % |
| 5 | Recuperadas tras recordatorio y venta cruzada | Sin registro | La define E-Commerce |
| 6 | Conversión por segmento | Histórico | La fija la mesa |
| 7 | ROAS por campaña | Expediente | La define Marketing |

**Ojo:** la guía dice «ocho indicadores» pero lista siete. Pregunten al docente cuál falta.

## 6. Supuestos y preguntas abiertas

- **Propuesta:** definir la meta numérica de respuestas automáticas (por ejemplo, el porcentaje de cotizaciones que hoy tendrían existencias según el histórico).
- ¿Cuál es el octavo indicador?
- ¿Se entrega en uno o dos módulos? La guía lo deja a criterio del equipo (receso de 3:00 a 3:30).
- Herramienta de construcción: la ruta de referencia es Google Sheets + AppSheet + Make + Gemini + Power BI Desktop, pero se permite HTML, Java, Lovable u otra.
- Uso de IA: permitido si se declara y se documenta.
