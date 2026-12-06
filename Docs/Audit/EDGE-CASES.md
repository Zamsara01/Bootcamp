# Escenarios Alternativos, Errores y Situaciones Límite — CarSystem 360

| Escenario | Estado Actual | Evidencia en Código | Riesgo / Comportamiento |
| :--- | :--- | :--- | :--- |
| **Usuario no autenticado** | **Controlado** | `authenticate` (`src/middlewares/auth.js`) | Retorna `401 AUTH_REQUIRED`; frontend redirige a `/login`. |
| **Sesión expirada** | **Controlado** | `jwt.verify` + `setUnauthorizedHandler` (`api.js`, `app.js`) | `401 INVALID_TOKEN` dispara toast y `logout()`. |
| **Usuario sin permisos (RBAC)** | **Controlado (con excepción IA)** | `requireRole` (`rbac.js`) | Bloquea rutas administrativas con `403`. **Excepción:** `confirmIdentification` en `autopartBenchmarkService.js` no verifica dueño. |
| **Formulario incompleto / Ley 1581** | **Controlado** | HTML `required` + `validateQuoteCompleteness` | Backend rechaza con `400` aunque se omita el frontend. |
| **Producto / Cliente inexistente** | **Controlado** | `404 PRODUCT_NOT_FOUND` / `CLIENT_NOT_FOUND` | Error JSON estructurado + toast en UI. |
| **Stock insuficiente** | **Controlado** | `cotizacionService.js` (`closeQuote` + `FOR UPDATE`) | Impide cierre `Ganada` (`409 INSUFFICIENT_STOCK`). |
| **Referencia / Correo duplicado** | **Controlado** | `409 DUPLICATE_SKU` / `EMAIL_ALREADY_EXISTS` | Capturado antes del `INSERT`. |
| **Error de BD / Integración Gemini** | **Controlado** | `errorHandler.js`, `visionProvider.js` | Mapea `503`/`429`/`500` sin exponer stack en producción. |
| **Tiempo de espera agotado** | **Sin gestionar** | `fetch()` en `public/js/api.js` | No usa `AbortController`; una petición colgada bloquea la espera indefinidamente. |
| **Doble clic en formularios** | **Sin gestionar** | Handlers `submit` en `public/js/modules.js` | Botones `submit` no se deshabilitan durante `await api(...)`. |
| **Concurrencia en creación de IDs** | **Parcialmente controlado** | `getNextId` en `Cotizacion.js`, `Cliente.js`, `PQR.js` | Usa `MAX(...) + 1` sin `SEQUENCE`; dos peticiones paralelas pueden colisionar en PK (`23505`). |
| **Navegación atrás / URL `/catalogo/:sku`** | **Parcialmente controlado** | `popstate` y `startAuthenticatedSession` en `app.js` | `popstate` ignora `:sku` y no cierra modales abiertos; `/catalogo/:sku` solo abre si el SKU está en página 1. |
| **Búsqueda global del header** | **Parcialmente controlado** | `#globalSearchInput` en `app.js` | Re-renderiza el módulo activo, pero 8 de 12 módulos ignoran `ctx.search`. |
