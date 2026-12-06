# Gestión de Imágenes y Edición de Productos en Catálogo

## 1. Almacenamiento y Persistencia de Imágenes

- **Ubicación en disco:** Las fotografías se almacenan en `${UPLOAD_DIR}/productos/` (por defecto `storage/uploads/productos/` en desarrollo y `/app/storage/uploads/productos/` dentro del contenedor Docker).
- **Persistencia en Docker:** `docker-compose.yml` monta el volumen dedicado `uploads_data:/app/storage/uploads`, preservando todas las imágenes entre reinicios y reconstrucciones del contenedor.
- **Base de datos:** La migración incremental [002_productos_imagenes_y_estado.sql](file:///opt/lampp/htdocs/bootcamp/src/db/migrations/002_productos_imagenes_y_estado.sql) agrega `imagen_url`, `imagen_nombre_original` y `activo` en `productos` sin almacenar binarios en PostgreSQL.
- **Imagen predeterminada:** Los productos sin fotografía (`imagen_url = null`) muestran [producto-placeholder.svg](file:///opt/lampp/htdocs/bootcamp/public/assets/images/producto-placeholder.svg).

## 2. Seguridad en Carga de Archivos (`src/middlewares/uploadImage.js`)

- Formatos permitidos: `JPG`, `JPEG`, `PNG` y `WEBP`.
- Validación triple: extensión de archivo, cabecera `Content-Type` MIME y firma binaria (*magic bytes*) del contenido.
- Límite de tamaño: `2 MB` por defecto (`MAX_IMAGE_SIZE_BYTES`).
- Nombres únicos con `crypto.randomUUID()` para impedir colisiones, ejecutables y ataques de *path traversal*.

## 3. Permisos por Rol y Endpoints

| Endpoint | `gerencia` | `asesor` | `cliente` | Anónimo |
| :--- | :---: | :---: | :---: | :---: |
| `GET /api/productos`, `GET /api/productos/:sku` | Sí (incluye inactivos y costos) | Sí (solo activos, sin costos) | Sí (solo activos, sin costos) | `401` |
| `POST /api/productos` | Sí (crea + auditoría) | `403` | `403` | `401` |
| `PUT /api/productos/:sku` | Sí (edita + auditoría) | `403` | `403` | `401` |
| `PATCH /api/productos/:sku/precio` | Sí (margen + auditoría) | `403` | `403` | `401` |
| `POST /api/productos/:sku/imagen` | Sí (sube + auditoría) | `403` | `403` | `401` |
| `DELETE /api/productos/:sku/imagen` | Sí (elimina + auditoría) | `403` | `403` | `401` |
