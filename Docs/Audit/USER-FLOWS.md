# Flujos de Navegación y Usuario — CarSystem 360

## 1. Mapa General de Navegación

```mermaid
flowchart TD
    A["/login o /register"] -->|JWT válido| B{"Rol de usuario"}
    B -->|cliente| C["/catalogo (Inicio Cliente)"]
    B -->|asesor / gerencia| D["/dashboard (Inicio Operativo)"]
    C --> E["/catalogo/:sku (Ficha Técnica)"]
    E -->|Cotizar| F["Modal Nueva Cotización"]
    C --> G["/identificacion-ia"]
    G -->|Confirmar SKU y Cotizar| F
    C --> H["/cotizaciones (Solo propias)"]
    D --> C
    D --> I["/inventario"]
    D --> J["/clientes -> Modal Ficha"]
    D --> H
    D --> K["/ventas"]
    D --> L["/campanas -> Copiar UTM"]
    D --> M["/interacciones"]
    D --> N["/pqr"]
    D --> O["/publicaciones"]
    D --> P["/seguimiento -> Dar de baja"]
    D --> Q["/base-conocimiento"]
    D -->|Solo gerencia| R["/configuracion (Políticas + Auditoría)"]
```

## 2. Rutas Críticas por Rol

| Flujo | Entrada | Permisos | Destino Exitoso | Destino en Error / Alternativo | Retorno |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Login / Registro** | `/login`, `/register` | Público | Token en `sessionStorage` → `/catalogo` o `/dashboard` | Mensaje inline en formulario (`401`/`400`/`409`) | Enlace alterno Login ↔ Register |
| **Catálogo → Cotizar** | `/catalogo` | Todos | Modal cotización → `POST /api/cotizaciones` → `/cotizaciones` | Toast de error (`400`/`422`); modal permanece abierto | Botón cerrar modal / Back |
| **Cotización Rama A / B** | `/cotizaciones` | Todos (crear); `asesor`/`gerencia` (responder/cerrar) | Rama A → `Respondida` inmediata; Rama B → `En bandeja` → `Respondida` → `Ganada`/`Perdida` | `422 MARGIN_BELOW_MINIMUM`, `409 INSUFFICIENT_STOCK`, `422 QUOTE_EXPIRED` | Cierre de modal y recarga de tabla |
| **Catálogo Admin** | `/catalogo` | `gerencia` | Crear/Editar/Subir Imagen → `POST`/`PUT` → recarga catálogo | Toast de error (`422` margen, `409` SKU duplicado) | Cancelar modal |
| **Identificación IA** | `/identificacion-ia` | Todos | `POST /api/ia/autopartes/analizar` → lista coincidencias → confirmar SKU → cotizar | `503` si falta `GEMINI_API_KEY`; `400` formato inválido | Nueva carga de imagen |
| **Perfil / Sesión** | Header `#profileBtn` | Todos | Modal solo lectura (Nombre, Correo, Rol) | N/A | Cerrar modal / `#logoutBtn` → `/login` |
