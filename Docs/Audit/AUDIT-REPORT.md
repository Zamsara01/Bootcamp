# Informe Final de Auditoría End-to-End — CarSystem 360

**Fecha:** 2026-12-06  
**Alcance:** Inspección estática completa de backend, frontend, migraciones y pruebas unitarias (`npm test`: 29/29 pasando; pruebas de integración contra PostgreSQL pendientes de instancia activa de BD en este entorno).

## Resumen de Hallazgos por Severidad

| ID | Severidad | Módulo | Resumen |
| :--- | :---: | :--- | :--- |
| **AUD-01** | **CRÍTICO** | `iaAutopartes` (`autopartBenchmarkService.js`) | IDOR en `POST /api/ia/autopartes/:id/confirmar`: un `cliente` puede confirmar o rechazar identificaciones de otro usuario. |
| **AUD-02** | **ALTO** | `Cotizacion.js`, `Cliente.js`, `PQR.js` | Generación de IDs con `MAX(...) + 1` sin secuencia SQL ni bloqueo, susceptible a colisión `23505` bajo concurrencia. |
| **AUD-03** | **MEDIO** | `public/js/modules.js` | Formularios sin bloqueo anti doble clic durante peticiones `fetch` en vuelo. |
| **AUD-04** | **MEDIO** | `public/js/api.js` | Ausencia de timeout (`AbortController`) en llamadas `fetch`. |
| **AUD-05** | **MEDIO** | `public/app.js` | Barra de búsqueda global (`#globalSearchInput`) recarga módulos que ignoran `ctx.search`; `popstate` no restaura `/catalogo/:sku` ni cierra modales. |
| **AUD-06** | **BAJO** | `public/js/modules.js` (`renderClientes`) | `PATCH /api/clientes/:id` implementado en backend pero sin botón/modal de edición en frontend. |
| **AUD-07** | **BAJO** | `public/app.js` (`#profileBtn`) | Modal de perfil es solo lectura (sin cambio de contraseña). |

---

## Detalle de Hallazgos

### AUD-01 — IDOR en confirmación de identificación IA (`CRÍTICO`)
- **Módulo afectado:** Identificación IA (`src/services/autopartBenchmarkService.js`).
- **Descripción:** `confirmIdentification(id, body, actor)` busca el registro por `id`, pero no valida que `existing.usuario_correo === actor.correo` cuando `actor.rol === 'cliente'`.
- **Pasos para reproducir:**
  1. Usuario A (`cliente`) sube una imagen en `POST /api/ia/autopartes/analizar` (obtiene `id = 1`).
  2. Usuario B (`cliente`) envía `POST /api/ia/autopartes/1/confirmar` con `{ decision: 'rechazada' }`.
- **Comportamiento actual:** La API actualiza el registro `1` y registra auditoría a nombre de Usuario B.
- **Comportamiento esperado:** Retornar `403 FORBIDDEN` si `actor.rol === 'cliente'` y `existing.usuario_correo !== actor.correo`.
- **Recomendación:** Validar propiedad antes de `updateConfirmation`.

### AUD-02 — Condición de carrera en `getNextId` (`ALTO`)
- **Módulo afectado:** `src/models/Cotizacion.js`, `Cliente.js`, `PQR.js`.
- **Descripción:** `getNextId` calcula `COALESCE(MAX(...), ...) + 1`.
- **Pasos para reproducir:** Enviar dos solicitudes concurrentes `POST /api/cotizaciones`.
- **Comportamiento actual:** Ambas transacciones pueden leer el mismo `MAX` y una fallar con error `500` por clave primaria duplicada.
- **Comportamiento esperado:** Secuencia PostgreSQL (`CREATE SEQUENCE`) o bloqueo dedicado que garantice unicidad atómica.
- **Recomendación:** Migrar `getNextId` a `nextval(...)` en PostgreSQL.

### AUD-03 — Doble envío en formularios (`MEDIO`)
- **Módulo afectado:** `public/js/modules.js` (`newQuoteForm`, `newClientForm`, `respForm`, `closeQForm`, `kbForm`).
- **Comportamiento actual:** El botón `submit` permanece habilitado durante el `await api(...)`.
- **Comportamiento esperado:** Deshabilitar el botón al enviar y rehabilitarlo en `finally`.

### AUD-04 — Peticiones HTTP sin timeout (`MEDIO`)
- **Módulo afectado:** `public/js/api.js`.
- **Comportamiento actual:** `fetch()` no tiene `AbortController`.
- **Comportamiento esperado:** Timeout configurable (ej. 15s / 30s para IA) con mensaje amigable al usuario.

### AUD-05 — Búsqueda global e historial SPA inconsistentes (`MEDIO`)
- **Módulo afectado:** `public/app.js`.
- **Comportamiento actual:** `#globalSearchInput` re-renderiza vistas como `/dashboard`, `/ventas`, `/campanas`, `/pqr` que no consumen `ctx.search`; `popstate` no cierra modales ni abre `/catalogo/:sku`.
- **Comportamiento esperado:** Limpiar o aplicar `ctx.search` consistentemente, cerrar modales en `popstate` y resolver `/catalogo/:sku` consultando `/api/productos/:sku` directamente.

### AUD-06 — Edición de clientes sin interfaz (`BAJO`)
- **Módulo afectado:** `public/js/modules.js` (`renderClientes`).
- **Comportamiento actual:** `PATCH /api/clientes/:id` existe en backend, pero la UI solo ofrece `Ver ficha`.
- **Comportamiento esperado:** Botón `Editar` en la ficha o tabla de clientes para `asesor`/`gerencia`.

### AUD-07 — Perfil sin actualización de contraseña (`BAJO`)
- **Módulo afectado:** `public/app.js` (`#profileBtn`).
- **Comportamiento actual:** Solo muestra nombre, correo y rol.
- **Comportamiento esperado:** Evaluar si se requiere endpoint `PATCH /api/auth/password` para usuarios locales.

---

## Infraestructura E2E Recomendada (Phase 8)
- **Pruebas API E2E:** Ya soportadas con `node --test` + `supertest` (ver `tests/e2e/e2e.test.js` y `tests/integration/api.test.js`, requieren PostgreSQL activo).
- **Pruebas Browser E2E (UI real):** El proyecto no tiene Playwright/Cypress instalado; para cubrir clics, modales, `sessionStorage` y `popstate` en navegador real se recomienda incorporar `playwright` como `devDependency` en una fase posterior.
