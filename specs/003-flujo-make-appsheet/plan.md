# Implementation Plan: Spec 003 — Flujo Make + AppSheet

**Branch**: `003-flujo-make-appsheet` | **Date**: 2026-12-06 | **Spec**: [spec.md](file:///opt/lampp/htdocs/bootcamp/specs/003-flujo-make-appsheet/spec.md)

## Technical Context

- **Integración**: Webhooks HTTP REST en Express protegidos con `X-Webhook-Token` (timing-safe comparison) e idempotencia vía tabla `webhook_eventos` (`X-Idempotency-Key`).
- **Make + Gemini**: Make invoca a Gemini usando únicamente datos del expediente + `GET /api/integraciones/base-conocimiento`, y envía `urgencia` + `borrador_ia` a `POST /api/webhooks/make/gemini-borrador`. Express rechaza cualquier payload que intente incluir `precio_cotizado`, `descuento_aplicado` o cierre.
- **Seguimiento**: Tabla `seguimiento` con `autoriza_seguimiento` (`false` por defecto), `baja`, `mensajes_enviados` (`<= 2`), `ultimo_envio`, `tipo_ultimo_mensaje`.
- **Artefactos externos**: `integrations/contracts/*.json`, `integrations/make/*.blueprint.json`, `integrations/appsheet/schema.json`, `Docs/Guides/make-appsheet-setup.md`.
