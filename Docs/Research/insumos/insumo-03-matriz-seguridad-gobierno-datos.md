# Insumo 3 — Matriz de seguridad y gobierno de datos

*Fuente: sección 4 de la guía. Las columnas de implementación y evidencia son **Propuesta** y dependen de la herramienta que elija el equipo (los ejemplos asumen Sheets + AppSheet + Make).*

El jurado verifica **dos** de los ocho controles al calificar. Conviene tener evidencia lista para los ocho.

## 1. Los ocho controles

| # | Control (guía) | Cómo implementarlo (propuesta) | Evidencia sugerida |
| --- | --- | --- | --- |
| 1 | Acceso solo para usuarios invitados o de prueba | App con inicio de sesión; lista de usuarios autorizados; sin acceso público a la hoja | Captura de la lista de usuarios y de un intento de acceso denegado |
| 2 | Solo gerencia cambia precios; el cliente no ve el costo | Permisos por rol; columna de costo oculta para cliente y asesor | Capturas de la vista de cada rol |
| 3 | Campos y Ley 1581 obligatorios | Campos requeridos y casilla de autorización en la solicitud | Captura del error al enviar incompleto |
| 4 | La clave de Gemini nunca va en la interfaz | La clave vive en Make o en un servidor, no en la app ni en el código del cliente | Captura del módulo de Make con la clave enmascarada y revisión de que la app no la contiene |
| 5 | Solo datos del caso, con correos del equipo | Datos del expediente únicamente; correos de prueba del equipo | Nota que lista el origen de los datos |
| 6 | Usuario y hora de cada cambio | Columnas de auditoría (quién y cuándo) en cotizaciones y precios | Captura de filas con usuario y marca de tiempo |
| 7 | Historial de versiones para restaurar | Historial de versiones de la hoja o repositorio | Captura del historial y una restauración probada |
| 8 | La IA clasifica y redacta; el asesor confirma precio y cierre | Gemini sin acceso a escribir precio ni estado; el asesor ejecuta ambos | Captura del flujo de Make y ejemplo de borrador editado por el asesor |

## 2. Reglas adicionales de gobierno

- El **seguimiento** pide una autorización separada, **sin marcar por defecto**, con opción de baja y **máximo dos mensajes**.
- A Gemini solo van datos del expediente, y responde **desde la base de conocimiento**.
- La **cartera** solo la ve gerencia.
- Una página documenta las **decisiones de nube** (dónde vive cada pieza y por qué).
- Claves fuera de la interfaz y **usuarios de prueba por rol**.
- Ningún pago es obligatorio.

## 3. Permisos por rol (propuesta)

| Dato o acción | Cliente | Asesor | Gerencia |
| --- | --- | --- | --- |
| Ver catálogo y precio de venta | Sí | Sí | Sí |
| Ver costo y margen | No | No | Sí |
| Crear solicitud | Sí | Sí | Sí |
| Ver bandeja de cotizaciones | Solo las suyas | Todas | Todas |
| Confirmar precio y enviar respuesta | No | Sí | Sí |
| Cambiar precios | No | No | Sí |
| Cerrar ganada o perdida con motivo | No | Sí | Sí |
| Ver tablero | No | Opcional | Sí |
| Ver cartera | No | No | Sí |

## 4. Uso responsable de la IA (10 % de la rúbrica)

- Declarar el uso de IA y entregar la **nota de IA con tres ejemplos declarados y corregidos**.
- La IA **no fija precios** y debe **resistir la manipulación**: el equipo de Contenidos prueba al menos tres intentos de manipular a la IA y documenta cómo se resisten.
- Piezas, diagramas y plantillas del frente de negocio van sin imágenes generadas por IA; la IA solo apoya ideas o textos y se declara.

## 5. Preguntas abiertas

- ¿Qué dos controles es más probable que verifique el jurado? La guía dice que los escoge él, así que no hay forma de saberlo; preparen los ocho.
- ¿Qué herramienta de historial de versiones usa cada pieza (hoja, app, código)?
