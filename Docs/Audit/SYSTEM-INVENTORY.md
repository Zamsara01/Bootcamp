# Inventario del Sistema — CarSystem 360

> **Alcance:** Auditoría estática sobre la implementación real en `src/`, `public/`, `integrations/` y `src/db/migrations/`.

## 1. Páginas y Rutas del Frontend (`public/app.js`, `public/index.html`)

| Ruta URL | Módulo (`id`) | Función Render (`modules.js`) | Roles Permitidos (UI) |
| :--- | :--- | :--- | :--- |
| `/login`, `/register` | Auth (`authView`) | `showAuthView` (`app.js`) | Público (no autenticado) |
| `/dashboard` | `dashboard` | `renderDashboard` | `asesor`, `gerencia` |
| `/catalogo`, `/catalogo/:sku` | `productos` | `renderProductos`, `openProductModal` | `cliente`, `asesor`, `gerencia` |
| `/identificacion-ia` | `identificacion_ia` | `renderIdentificacionIA` | `cliente`, `asesor`, `gerencia` |
| `/inventario` | `inventario` | `renderInventario` | `asesor`, `gerencia` |
| `/clientes` | `clientes` | `renderClientes`, `openClientModal` | `asesor`, `gerencia` |
| `/cotizaciones` | `cotizaciones` | `renderCotizaciones`, `openNewQuoteModal` | `cliente`, `asesor`, `gerencia` |
| `/ventas` | `ventas` | `renderVentas` | `asesor`, `gerencia` |
| `/campanas` | `campanas` | `renderCampanas` | `asesor`, `gerencia` |
| `/interacciones` | `interacciones` | `renderInteracciones` | `asesor`, `gerencia` |
| `/pqr` | `pqr` | `renderPqr` | `asesor`, `gerencia` |
| `/publicaciones` | `publicaciones` | `renderPublicaciones` | `asesor`, `gerencia` |
| `/seguimiento` | `seguimiento` | `renderSeguimiento` | `asesor`, `gerencia` |
| `/base-conocimiento` | `base_conocimiento` | `renderBaseConocimiento` | `asesor`, `gerencia` |
| `/configuracion` | `configuracion` | `renderConfiguracion` | `gerencia` |

## 2. Endpoints de API, Controladores, Servicios y Modelos

| Prefijo / Ruta | Método(s) | Middleware Auth/RBAC | Controlador | Servicio / Modelo |
| :--- | :--- | :--- | :--- | :--- |
| `/health`, `/ready` | `GET` | Público | Inline en `src/app.js` | `getPool()` |
| `/api/auth/register`, `/login`, `/me` | `POST`, `POST`, `GET` | Público / `authenticate` (`/me`) | `auth.controller.js` | `Usuario`, `auditService` |
| `/api/productos` (`/:sku`, `/precio`, `/imagen`) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `authenticate`, `requireRole('gerencia')` en escritura | `productos.controller.js` | `productoService`, `searchQueryService`, `Producto` |
| `/api/inventario` | `GET` | `authenticate`, `requireRole('asesor','gerencia')` | `inventario.controller.js` | `Inventario` |
| `/api/clientes` (`/:id`) | `GET`, `POST`, `PATCH` | `authenticate`, `requireRole('asesor','gerencia')` | `clientes.controller.js` | `Cliente`, `auditService` |
| `/api/cotizaciones` (`/:id/responder`, `/:id/cerrar`) | `GET`, `POST`, `PATCH`, `POST` | `authenticate`, `requireRole('asesor','gerencia')` en responder/cerrar | `cotizaciones.controller.js` | `cotizacionService`, `Cotizacion`, `Venta`, `Seguimiento` |
| `/api/ventas` | `GET` | `authenticate`, `requireRole('asesor','gerencia')` | `ventas.controller.js` | `Venta` |
| `/api/campanas` | `GET` | `authenticate`, `requireRole('asesor','gerencia')` | `campanas.controller.js` | `Campana` |
| `/api/interacciones` | `GET`, `POST` | `authenticate`, `requireRole('asesor','gerencia')` | `interacciones.controller.js` | `Interaccion` |
| `/api/pqr` (`/:id`) | `GET`, `POST`, `PATCH` | `authenticate`, `requireRole('asesor','gerencia')` | `pqr.controller.js` | `PQR`, `auditService` |
| `/api/publicaciones` | `GET` | `authenticate`, `requireRole('asesor','gerencia')` | `publicaciones.controller.js` | `Publicacion` |
| `/api/seguimiento` (`/:id/baja`) | `GET`, `POST` | `authenticate`, `requireRole('asesor','gerencia')` | `seguimiento.controller.js` | `Seguimiento` |
| `/api/base-conocimiento` | `GET`, `POST` | `authenticate`, `requireRole('asesor','gerencia')` / `'gerencia'` | `baseConocimiento.controller.js` | `BaseConocimiento` |
| `/api/politicas` (`/descuentos/*`, `/auditoria/logs`) | `GET`, `PUT` | `authenticate`, `requireRole('gerencia')` en escritura/logs | `policies.controller.js` | `policyService`, `Politica`, `Auditoria` |
| `/api/indicadores` | `GET` | `authenticate`, `requireRole('asesor','gerencia')` | `indicadores.controller.js` | `indicadoresService` |
| `/api/ia/autopartes` (`/analizar`, `/:id/confirmar`, `/historial`) | `POST`, `POST`, `GET` | `authenticate` (+ `parseMemoryImage` en `/analizar`) | `iaAutopartes.controller.js` | `autopartBenchmarkService`, `visionProvider`, `IdentificacionAutoparte` |
| `/api/webhooks/*`, `/api/integraciones/*` | `GET`, `POST` | `requireWebhookToken` (`X-Webhook-Token`) | `integraciones.controller.js` | `webhookService`, `WebhookEvento` |

## 3. Tablas de PostgreSQL (`001`–`004`)
`schema_migrations`, `usuarios`, `configuracion_negocio`, `descuentos_tipo_cliente`, `auditoria_cambios`, `productos`, `inventario`, `clientes`, `cotizaciones_historico`, `cotizaciones`, `ventas`, `campanas`, `interacciones`, `pqr`, `publicaciones`, `base_conocimiento`, `seguimiento`, `webhook_eventos`, `identificaciones_autopartes`.

## 4. Middlewares e Integraciones Externas
- **Middlewares:** `helmet`, `cors`, `express.json`, `authenticate` (`auth.js`), `requireRole` / `sanitizeProductByRole` (`rbac.js`), `uploadProductImage` / `parseMemoryImage` (`uploadImage.js`), `requireWebhookToken` (`webhookAuth.js`), `errorHandler` (`errorHandler.js`).
- **Integraciones:** Google Gemini (`visionProvider.js`), Make (`integrations/make/*.blueprint.json`), AppSheet (`integrations/appsheet/schema.json`), GCP Cloud Run / Cloud SQL (`cloudbuild.yaml`).
