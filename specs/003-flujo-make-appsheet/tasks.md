# Tasks: Spec 003 — Flujo Make + AppSheet

- [ ] T301 Crear migraciones SQL para `webhook_eventos` y `seguimiento`
- [ ] T302 Implementar middleware `src/middlewares/webhookAuth.js` y servicio de idempotencia `src/services/webhookService.js`
- [ ] T303 Implementar endpoints `/api/webhooks/appsheet/cotizaciones`, `/api/webhooks/make/gemini-borrador`, `/api/webhooks/make/seguimiento-resultado`
- [ ] T304 Implementar endpoints `/api/integraciones/seguimiento/pendientes`, `/api/integraciones/seguimiento/baja` y `/api/integraciones/base-conocimiento`
- [ ] T305 Crear contratos JSON Schema (`integrations/contracts/`), blueprints Make (`integrations/make/`) y esquema AppSheet (`integrations/appsheet/`) sin credenciales ni IDs reales
- [ ] T306 Redactar guía de configuración manual `Docs/Guides/make-appsheet-setup.md`
- [ ] T307 Crear pruebas de integración para webhooks (token inválido, idempotencia, bloqueo de precio por Gemini, límite de 2 mensajes de seguimiento)
