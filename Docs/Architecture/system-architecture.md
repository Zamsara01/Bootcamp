# Arquitectura del Sistema — Carsystem 360

## 1. Diagrama de Componentes

```mermaid
flowchart LR
    UI["Navegador (HTML/CSS/JS)"] -->|HTTPS REST + JWT| API["Express.js API (src/app.js)"]
    APP["AppSheet"] -->|Webhook Bot| MAKE["Make (Escenarios 1 y 2)"]
    MAKE -->|HTTPS + X-Webhook-Token| API
    MAKE -->|Prompt + Base Conocimiento| GEM["Google Gemini"]
    API -->|Middlewares: Auth, RBAC, Audit| SVC["Servicios de Dominio"]
    SVC -->|ACID / SELECT FOR UPDATE| PG[("PostgreSQL 16")]
```

## 2. Flujo de Información (Cotizaciones Rama A / Rama B y Seguimiento)

```mermaid
sequenceDiagram
    participant U as AppSheet / UI Local
    participant M as Make
    participant E as Express Backend
    participant G as Gemini (vía Make)
    participant DB as PostgreSQL

    U->>E: POST /api/cotizaciones (o Webhook AppSheet)
    E->>DB: Valida completitud, Ley 1581 y stock_fisico >= cantidad
    alt Rama A: Con existencias
        E->>DB: Calcula precio, margen >= 20%, vigencia +15d, estado=Respondida
        E-->>U: Respuesta inmediata con precio y vigencia
    else Rama B: Sin existencias
        E->>DB: Guarda estado=En bandeja (sin precio)
        E-->>M: ruta = RAMA_B_BANDEJA_ASESOR
        M->>E: GET /api/integraciones/base-conocimiento
        M->>G: Clasifica urgencia y redacta borrador (sin precio ni cierre)
        M->>E: POST /api/webhooks/make/gemini-borrador
        E->>DB: Guarda urgencia y borrador_ia + auditoría
    end
```

## 3. Arquitectura GCP y Estrategia Docker (Local vs Producción)

```mermaid
flowchart TB
    subgraph Local["Entorno Local (Docker Compose)"]
        CAPP["Contenedor app (Dockerfile)"] --> CDB[("Contenedor db (postgres:16)")]
    end
    subgraph GCP["Google Cloud Platform"]
        CB["Cloud Build (cloudbuild.yaml)"] --> AR["Artifact Registry"]
        AR --> CR["Cloud Run (carsystem-360)"]
        SM["Secret Manager"] -.->|PGPASSWORD, JWT_SECRET, WEBHOOK_TOKEN| CR
        CR -->|Unix Socket /cloudsql| CSQL[("Cloud SQL PostgreSQL 16")]
        CR -->|stdout/stderr JSON| LOG["Cloud Logging / Monitoring"]
    end
```

## 4. Seguridad (Spec 004)

- **Controles 1 y 2:** Autenticación JWT y RBAC estricto (`cliente`, `asesor`, `gerencia`); `costo_promedio_cop` y márgenes ocultos fuera de `gerencia`.
- **Control 3:** Validación de campos obligatorios + Ley 1581; autorización de seguimiento separada y en `false` por defecto.
- **Control 4:** Secretos en `.env` local y en **Secret Manager** en GCP; clave de Gemini exclusivamente en Make.
- **Control 6 y 7:** Auditoría en `auditoria_cambios`, Git y migraciones SQL versionadas.
- **Control 8:** Express rechaza HTTP `422` si Make/Gemini intenta fijar precio o cerrar venta.
