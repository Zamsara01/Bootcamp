# Arquitectura MVC — CarSystem 360

El backend de CarSystem sigue el patrón **Model–View–Controller (MVC)** enriquecido con una capa de **Services** para orquestar lógica de negocio multi-modelo y transacciones ACID en PostgreSQL.

## 1. Responsabilidad por Carpeta

| Carpeta | Capa | Responsabilidad |
| :--- | :--- | :--- |
| `src/config/` | Configuración | Variables de entorno (`env.js`) y pool/transacciones PostgreSQL (`database.js`). |
| `src/models/` | **Model** | Consultas SQL parametrizadas sobre PostgreSQL. Sin lógica HTTP ni respuestas. |
| `src/services/` | Lógica de Negocio | Reglas comerciales (existencias, vigencia 15d, margen 20%, descuentos), auditoría y transacciones ACID. |
| `src/controllers/` | **Controller** | Validación de entrada HTTP, invocación a `services/` o `models/`, y serialización de respuesta JSON. |
| `src/routes/` | Ruteo | Mapeo de endpoints REST hacia middlewares y controladores. |
| `src/middlewares/` | Transversal | Autenticación JWT (`auth.js`), RBAC (`rbac.js`), token de webhook (`webhookAuth.js`) y errores (`errorHandler.js`). |
| `public/` | **View** | Interfaz web HTML/CSS/JS vanilla y activos gráficos (`public/assets/images/`) servidos por Express. |
| `src/db/` | Infraestructura BD | Migraciones SQL versionadas y seed idempotente desde `data/raw/*.csv`. |

## 2. Flujo de una Petición HTTP

```mermaid
sequenceDiagram
    participant V as View (public/)
    participant R as Route (src/routes/)
    participant M as Middleware (auth / rbac)
    participant C as Controller (src/controllers/)
    participant S as Service (src/services/)
    participant MO as Model (src/models/)
    participant DB as PostgreSQL

    V->>R: HTTP Request + Bearer JWT
    R->>M: authenticate() + requireRole()
    M->>C: req.user validado
    C->>S: Invoca caso de uso
    S->>MO: Ejecuta operaciones en transacción
    MO->>DB: SQL parametrizado ($1, $2...)
    DB-->>MO: Filas / Resultado
    MO-->>S: Entidad de dominio
    S-->>C: Resultado sanitizado por rol
    C-->>V: HTTP JSON Response
```

## 3. Ejemplo Completo de Módulo MVC (`Productos`)

1. **Route** (`src/routes/productos.routes.js`):
   - `PATCH /api/productos/:sku/precio` aplica `authenticate`, `requireRole('gerencia')` y delega a `productosController.patchPrice`.
2. **Controller** (`src/controllers/productos.controller.js`):
   - Extrae `req.params.sku`, `req.body.precio_cop` y `req.user`, llama a `productoService.updateProductPrice(...)` y responde `res.json({ producto })`.
3. **Service** (`src/services/productoService.js`):
   - Abre transacción (`withTransaction`), obtiene precio/costo con bloqueo (`Producto.findForPriceUpdate`), verifica el margen bruto mínimo (20% configurable vía `policyService`), actualiza el precio (`Producto.updatePrice`) y registra auditoría (`auditService`).
4. **Model** (`src/models/Producto.js`):
   - Ejecuta `SELECT ... FOR UPDATE OF p` y `UPDATE productos SET precio_cop = $1 ...` usando parámetros posicionales.
5. **View** (`public/js/modules.js`):
   - Consume `PATCH /api/productos/:sku/precio` desde la ficha técnica de producto (visible solo para `gerencia`).
