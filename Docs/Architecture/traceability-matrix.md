# Matriz de Trazabilidad (Insumos → Specs → Requisitos → Tareas)

| Insumo / Fuente | Concepto / Control | Spec | Requisitos (`FR-*`) | Tareas |
| :--- | :--- | :--- | :--- | :--- |
| `insumo-01`, `insumo-04`, `data/raw/*.csv` | Carga real de 9 CSVs, catálogo 12 SKUs, histórico separado, KPIs con mediana | Spec 001 | FR-001, FR-002, FR-007 | T101, T102, T103, T105 |
| `insumo-02` (Comp. 1–5) | Ficha local, solicitud con completitud + Ley 1581, Rama A/B, cierre con motivo y descuento de stock | Spec 001 | FR-003, FR-004, FR-005, FR-006 | T104, T106, T107 |
| `insumo-01`, `insumo-03` (Control 4 y nube), `insumo-06` (`despliegue.txt`) | Contenerización Docker, paridad local/GCP, Cloud Run, Cloud SQL, Secret Manager, Artifact Registry, Cloud Build | Spec 002 | FR-001..FR-006 | T201..T206 |
| `insumo-02` (Sec. 2 y 3), `insumo-03` (Control 8), `insumo-05` | Webhooks AppSheet/Make, idempotencia, Gemini vía Make sin fijar precio, seguimiento máx. 2 mensajes | Spec 003 | FR-001..FR-005 | T301..T307 |
| `insumo-03` (Controles 1–8, RBAC, Ley 1581, IA) + Reglas comerciales aprobadas | Auth JWT, RBAC (`cliente`/`asesor`/`gerencia`), auditoría, vigencia 15d, margen 20%, descuento 0%, stock `>= cantidad`, seguridad GCP | Spec 004 | FR-001..FR-006 | T001..T006 |
