# Carsystem 360 — Project Constitution

## 1. Principios Fundamentales

- **Spec-Driven Development (SDD):** Ninguna funcionalidad se implementa sin una especificación aprobada (`spec.md`), un plan técnico (`plan.md`) y tareas trazables (`tasks.md`) en `specs/NNN-<feature>/`.
- **Claridad y Simplicidad:** Arquitectura modular en Node.js + Express.js con frontend HTML/CSS/JS vanilla servido por Express; evitar frameworks o servicios innecesarios.
- **Datos Reales y Persistencia:** La aplicación local debe operar con persistencia real en PostgreSQL (cargado desde `data/raw/`) y comportamiento equivalente a producción, sin datos ficticios ni simulaciones en flujos principales.
- **Decisiones Justificadas:** Toda decisión arquitectónica o cambio de alcance respecto a los insumos base se registra en `Docs/Decisions/ADR-NNN-*.md`.

## 2. Estándares de Calidad

- Código JavaScript/Node.js modular con separación clara entre rutas, controladores, servicios de negocio, repositorios/datos y middlewares.
- Validación estricta de entradas y salidas en API REST y webhooks.
- Cero secretos, tokens o credenciales en el código fuente o repositorio Git.
- Toda regla comercial (existencias, vigencia, margen mínimo, descuentos) debe ser configurable en base de datos/variables de entorno y nunca hardcodeada.

## 3. Arquitectura y Mantenibilidad

- **Backend:** Node.js + Express.js (API REST + servidor de archivos estáticos HTML/CSS/JS).
- **Base de datos:** PostgreSQL con migraciones versionadas y seed idempotente desde `data/raw/`.
- **Contenedores y despliegue:** Docker y Docker Compose para paridad local/producción; preparación para Google Cloud Platform (Cloud Run, Cloud SQL for PostgreSQL, Artifact Registry, Secret Manager, Cloud Build).
- **Integraciones:** Make invoca a Gemini y orquesta flujos externos; Express expone endpoints autenticados, idempotentes y validados para Make y AppSheet.

## 4. Seguridad y Gobierno de Datos (Controles `insumo-03`)

- **Control 1 (Acceso):** Autenticación obligatoria y acceso restringido a usuarios autorizados/de prueba.
- **Control 2 (RBAC):** Permisos estrictos por rol (`cliente`, `asesor`, `gerencia`). Solo `gerencia` modifica precios, reglas de negocio y visualiza `costo_promedio_cop`, márgenes y cartera.
- **Control 3 (Ley 1581 y completitud):** Campos obligatorios y aceptación explícita de tratamiento de datos (Ley 1581) requeridos en toda solicitud; autorización de seguimiento separada y **sin marcar por defecto** (máximo 2 mensajes, con opción de baja).
- **Control 4 (Secretos):** Claves de Gemini, BD y webhooks fuera de la interfaz y del repositorio (variables de entorno en local, Secret Manager en GCP).
- **Control 5 (Datos del caso):** Solo datos del expediente/prototipo y correos de prueba autorizados.
- **Control 6 (Auditoría):** Registro de usuario y marca de tiempo (`creado_por`, `modificado_por`, `modificado_en` + tabla `auditoria_cambios`) en cambios de precios, cotizaciones, cierres y configuración.
- **Control 7 (Versionado):** Historial de versiones en Git y migraciones reversibles/trazables.
- **Control 8 (Gobierno de IA):** Gemini (invocado vía Make) únicamente clasifica urgencia y redacta borradores desde la base de conocimiento; **nunca fija precios, aprueba descuentos ni cierra ventas**.

## 5. Testing

- Pruebas unitarias para reglas de negocio (existencias, vigencia, margen mínimo, descuentos, RBAC).
- Pruebas de integración contra PostgreSQL real en entorno local para flujos de API, concurrencia de stock y webhooks Make/AppSheet (incluyendo idempotencia).
- Ninguna tarea o spec se marca como validado sin ejecutar y verificar sus pruebas.

## 6. Documentación

- Cumplir con [Docs/Guides/documentation-standards.md](Docs/Guides/documentation-standards.md).
- Mantener trazabilidad explícita entre `Docs/Research/insumos/`, `specs/`, `Docs/Architecture/`, `Docs/Decisions/` y código fuente.

## 7. Gestión de Cambios

- Cambios en requisitos funcionales se actualizan primero en `specs/NNN-*/spec.md` y se propagan a `plan.md` y `tasks.md`.
- Cambios en reglas comerciales aprobadas se aplican mediante configuración administrativa registrada en `auditoria_cambios`.

## 8. Restricciones Tecnológicas

- **Stack aprobado:** Node.js, Express.js, PostgreSQL, Docker, Docker Compose, HTML/CSS/JS vanilla, GCP (Cloud Run, Cloud SQL, Artifact Registry, Secret Manager, Cloud Build), Make + AppSheet.
- **Restricción de despliegue:** No ejecutar despliegues reales ni crear recursos facturables en GCP sin autorización explícita del usuario.

## Governance

- Esta constitución prevalece sobre prácticas ad-hoc; cualquier excepción debe justificarse mediante ADR.
- Las enmiendas se realizan mediante `/speckit-constitution` actualizando versión y fecha.

**Version**: 1.0.0 | **Ratified**: 2026-12-06 | **Last Amended**: 2026-12-06
