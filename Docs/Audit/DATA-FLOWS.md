# Trazabilidad de Datos — CarSystem 360

## 1. Flujo Cotización (Rama A y Rama B)

```mermaid
sequenceDiagram
    participant UI as Frontend (modules.js)
    participant API as Express (/api/cotizaciones)
    participant Auth as authenticate / RBAC
    participant Svc as cotizacionService.js
    participant DB as PostgreSQL

    UI->>API: POST /api/cotizaciones (JSON)
    API->>Auth: Verifica Bearer JWT
    Auth->>Svc: createQuote(body, req.user)
    Svc->>Svc: validateQuoteCompleteness (Ley 1581, canal, tipo_cliente)
    Svc->>DB: BEGIN + SELECT stock_fisico (Producto)
    alt stock_fisico >= cantidad (Rama A)
        Svc->>DB: Consulta politica margen_minimo y descuento
        Svc->>DB: INSERT cotizaciones (estado='Respondida', precio, vigencia 15d)
    else stock_fisico < cantidad (Rama B)
        Svc->>DB: INSERT cotizaciones (estado='En bandeja', precio=NULL)
    end
    Svc->>DB: INSERT seguimiento + INSERT auditoria_cambios + COMMIT
    Svc-->>UI: 201 Created (sanitizeQuoteForRole)
```

## 2. Verificación de Capas por Módulo

| Módulo | Origen (UI/Webhook) | Transformación / Validación | Persistencia (PostgreSQL) | Retorno a UI | Observaciones de Trazabilidad |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Auth** | `#loginForm`, `#registerForm` | `validateRegistrationInput`, `rol='cliente'` forzado | `usuarios`, `auditoria_cambios` | JWT + `usuario` | Seguro contra escalamiento de rol en registro. |
| **Productos** | `#prodFilterForm`, modales Gerencia | `expandSearchQuery`, `sanitizeProductByRole`, margen >= 20% | `productos`, `inventario`, `auditoria_cambios` | Lista/ficha sin costos para cliente/asesor | `activo` se soporta en backend pero requiere revisión en UI. |
| **Cotizaciones** | `#newQuoteForm`, `#respForm`, `#closeQForm` | `validateQuoteCompleteness`, margen, vigencia, `FOR UPDATE` | `cotizaciones`, `seguimiento`, `inventario`, `ventas` | Estado actualizado y recarga de tabla | `getNextId` usa `MAX` sin secuencia/lock (riesgo en concurrencia). |
| **Clientes** | `#newClientForm` | `autoriza_tratamiento_datos === true` | `clientes`, `auditoria_cambios` | Tabla recargada | `PATCH /api/clientes/:id` existe en API pero no tiene botón en UI. |
| **IA Autopartes** | `#aiForm` (multipart) | `parseMemoryImage`, Gemini, `matchAgainstBenchmark` | `identificaciones_autopartes`, `auditoria_cambios` | Coincidencias + confirmación | `confirmIdentification` no valida propiedad por `usuario_correo` para `cliente`. |
| **Webhooks Make/AppSheet** | `X-Webhook-Token` + `X-Idempotency-Key` | `assertNoPriceOrCloseMutation` (Control 8) | `webhook_eventos`, `cotizaciones`, `seguimiento` | JSON idempotente | Control 8 aplicado estrictamente en backend. |
