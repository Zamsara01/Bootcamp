# Guía de Configuración Manual: Make + AppSheet

Este documento detalla los pasos manuales requeridos en plataformas externas (Make y AppSheet), ya que no se incluyen credenciales ni identificadores reales en el repositorio.

## 1. Requisitos previos

1. Backend Express desplegado en Cloud Run (o expuesto mediante túnel HTTPS en pruebas locales).
2. Configurar el secreto `WEBHOOK_TOKEN` (en `.env` local o en **Secret Manager** en GCP).
3. Contar con una cuenta de Make y una clave API de Google Gemini almacenada **únicamente dentro de la conexión de Make** (Control 4 de `insumo-03`).

## 2. Configuración en Make

### Escenario 1: Cotización Rama A / Rama B + Gemini
1. Crear un nuevo escenario e importar o replicar [cotizaciones-router.blueprint.json](file:///opt/lampp/htdocs/bootcamp/integrations/make/cotizaciones-router.blueprint.json).
2. Crear un módulo **Custom Webhook** y copiar su URL generada.
3. En los módulos HTTP hacia el backend Express, configurar:
   - `URL`: `<BACKEND_BASE_URL>/api/webhooks/appsheet/cotizaciones`
   - Header `X-Webhook-Token`: el valor configurado en `WEBHOOK_TOKEN`.
   - Header `X-Idempotency-Key`: identificador único del evento enviado por AppSheet.
4. En la **Rama B (`RAMA_B_BANDEJA_ASESOR`)**:
   - Consultar `GET <BACKEND_BASE_URL>/api/integraciones/base-conocimiento`.
   - Configurar Gemini con un prompt de sistema que prohíba fijar precios, aprobar descuentos o cerrar ventas (Control 8).
   - Enviar el resultado a `POST <BACKEND_BASE_URL>/api/webhooks/make/gemini-borrador` (el backend rechazará HTTP `422` si intenta enviar campos de precio o estado).

### Escenario 2: Seguimiento automático
1. Crear el segundo escenario basado en [seguimiento-programado.blueprint.json](file:///opt/lampp/htdocs/bootcamp/integrations/make/seguimiento-programado.blueprint.json).
2. Programar intervalo cada **15 minutos** (o **2 minutos** durante la evaluación del jurado).
3. Consultar `GET <BACKEND_BASE_URL>/api/integraciones/seguimiento/pendientes`, enviar el correo correspondiente y reportar a `POST <BACKEND_BASE_URL>/api/webhooks/make/seguimiento-resultado`.

## 3. Configuración en AppSheet

1. Crear las vistas y campos requeridos descritos en [schema.json](file:///opt/lampp/htdocs/bootcamp/integrations/appsheet/schema.json).
2. Asegurar que `autorizacion_ley_1581` sea obligatoria y que `autoriza_seguimiento` esté **desmarcada (`false`) por defecto**.
3. Configurar un **Automation Bot** al crear una cotización que dispare el webhook de Make con el payload definido en [appsheet-cotizacion.schema.json](file:///opt/lampp/htdocs/bootcamp/integrations/contracts/appsheet-cotizacion.schema.json).
