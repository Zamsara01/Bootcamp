# Modelo de Datos — Carsystem 360

Este documento formaliza el modelo de datos en PostgreSQL 16 y resuelve las diferencias entre `insumo-04-modelo-datos-propuesto.md` y los 9 archivos CSV reales en `data/raw/`.

## 1. Resolución de diferencias (`insumo-04` vs `data/raw/*.csv`)

| Propuesta en `insumo-04` | Realidad en `data/raw/*.csv` | Resolución adoptada |
| :--- | :--- | :--- |
| Tabla única `referencias(id_referencia, marca, linea, anio, precio_venta, costo, existencias)` | Dos archivos separados: `productos.csv` (`sku`, `producto`, `categoria`, `precio_cop`, `marca`, `referencia_fabricante`, `compatibilidad`, `especificacion`, `garantia_meses`, `proveedor`) e `inventario.csv` (`sku`, `ubicacion`, `stock_registrado`, `stock_fisico`, `diferencia`, `stock_minimo`, `tiempo_reposicion_dias`, `costo_promedio_cop`, ...) | Se mantienen dos tablas normalizadas `productos` e `inventario` enlazadas por `sku` (PK/FK). Los filtros de catálogo usan `marca`, `categoria` y búsqueda sobre `compatibilidad` (que contiene línea y años). |
| `cotizaciones` única o mezcla de campos | `cotizaciones.csv` trae 96 registros históricos (`cotizacion_id`, `fecha`, `cliente_id`, `sku`, `cantidad`, `canal`, `horas_respuesta`, `estado`, `motivo_perdida`) | Se separa estrictamente `cotizaciones_historico` (96 registros de línea base) de `cotizaciones` (operación viva con Ley 1581, Rama A/B, vigencia, urgencia y borrador IA). |

## 2. Cobertura de los 9 CSVs y tablas de sistema

| Origen / Propósito | Tabla PostgreSQL | Clave |
| :--- | :--- | :--- |
| `data/raw/productos.csv` (12 SKUs) | `productos` | `sku` |
| `data/raw/inventario.csv` (12 SKUs) | `inventario` | `sku` (FK `productos`) |
| `data/raw/clientes.csv` | `clientes` | `cliente_id` |
| `data/raw/cotizaciones.csv` (96 base) | `cotizaciones_historico` | `cotizacion_id` |
| `data/raw/ventas.csv` + cierres `Ganada` | `ventas` | `venta_id` |
| `data/raw/campanas.csv` | `campanas` | `campana_id` |
| `data/raw/interacciones.csv` | `interacciones` | `interaccion_id` |
| `data/raw/pqr.csv` | `pqr` | `pqr_id` |
| `data/raw/publicaciones.csv` | `publicaciones` | `post_id` |
| Operación viva de cotizaciones | `cotizaciones` | `id_cotizacion` |
| Seguimiento automático (`<= 2` msgs) | `seguimiento` | `id_cotizacion` (FK `cotizaciones`) |
| Base de conocimiento para Gemini | `base_conocimiento` | `id` |
| Idempotencia Make / AppSheet | `webhook_eventos` | `id`, `idempotency_key` UNIQUE |
| Usuarios y roles (Control 1 y 2) | `usuarios` | `id`, `correo` UNIQUE |
| Reglas comerciales configurables | `configuracion_negocio` | `clave` |
| Descuentos por `tipo_cliente` | `descuentos_tipo_cliente` | `tipo_cliente` |
| Auditoría inmutable (Control 6) | `auditoria_cambios` | `id` |
