const path = require('path');
const bcrypt = require('bcryptjs');
const { getPool } = require('./pool');
const { env } = require('../config/env');
const { parseCsvFile } = require('../utils/csvParser');
const { PRODUCT_IMAGE_MAP } = require('./productImageMap');

const DATA_DIR = path.resolve(__dirname, '../../data/raw');

function toBoolSiNo(val) {
  if (!val) return false;
  return String(val).trim().toLowerCase() === 'sí' || String(val).trim().toLowerCase() === 'si';
}

function toNum(val, fallback = 0) {
  if (val === '' || val === null || val === undefined) return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function toDateOrNull(val) {
  if (!val || !String(val).trim()) return null;
  return String(val).trim();
}

async function seedDatabase() {
  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Usuarios de prueba por rol (Control 1 y 5 de insumo-03)
    const passwordHash = await bcrypt.hash(env.defaultTestPassword, 10);
    const usuarios = [
      ['cliente@carsystem.test', 'Cliente Prueba', 'cliente'],
      ['asesor@carsystem.test', 'Asesor Prueba', 'asesor'],
      ['gerencia@carsystem.test', 'Gerencia Prueba', 'gerencia'],
    ];
    for (const [correo, nombre, rol] of usuarios) {
      await client.query(
        `INSERT INTO usuarios (correo, nombre, password_hash, rol, activo)
         VALUES ($1, $2, $3, $4, TRUE)
         ON CONFLICT (correo) DO NOTHING`,
        [correo, nombre, passwordHash, rol]
      );
    }

    // 2. Políticas globales iniciales (aprobadas por usuario)
    const politicas = [
      ['vigencia_dias', '15', 'Vigencia predeterminada de cotizaciones en días calendario'],
      ['margen_minimo', '0.20', 'Margen bruto mínimo permitido (0.20 = 20%)'],
      ['regla_existencias', 'stock_fisico >= cantidad_solicitada', 'Criterio de disponibilidad para respuesta automática'],
    ];
    for (const [clave, valor, descripcion] of politicas) {
      await client.query(
        `INSERT INTO configuracion_negocio (clave, valor, descripcion, actualizado_por)
         VALUES ($1, $2, $3, 'seed')
         ON CONFLICT (clave) DO NOTHING`,
        [clave, valor, descripcion]
      );
    }

    // 3. Descuentos predeterminados por tipo de cliente (0% sin regla explícita)
    for (const tipo of ['Taller', 'Particular']) {
      await client.query(
        `INSERT INTO descuentos_tipo_cliente (tipo_cliente, porcentaje_descuento, activo, actualizado_por)
         VALUES ($1, 0, TRUE, 'seed')
         ON CONFLICT (tipo_cliente) DO NOTHING`,
        [tipo]
      );
    }

    // 4. Productos (12 referencias reales + imágenes iniciales de assets)
    const productos = parseCsvFile(path.join(DATA_DIR, 'productos.csv'));
    for (const p of productos) {
      const img = PRODUCT_IMAGE_MAP[p.sku] || null;
      await client.query(
        `INSERT INTO productos
          (sku, producto, categoria, precio_cop, marca, referencia_fabricante, compatibilidad, especificacion, garantia_meses, proveedor, imagen_url, imagen_nombre_original)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         ON CONFLICT (sku) DO UPDATE
           SET imagen_url = COALESCE(productos.imagen_url, EXCLUDED.imagen_url),
               imagen_nombre_original = COALESCE(productos.imagen_nombre_original, EXCLUDED.imagen_nombre_original)`,
        [
          p.sku,
          p.producto,
          p.categoria,
          toNum(p.precio_cop),
          p.marca,
          p.referencia_fabricante,
          p.compatibilidad,
          p.especificacion,
          toNum(p.garantia_meses, 0),
          p.proveedor,
          img ? img.url : null,
          img ? img.original : null,
        ]
      );
    }

    // 5. Inventario (stock_fisico, stock_registrado, costo_promedio_cop)
    const inventario = parseCsvFile(path.join(DATA_DIR, 'inventario.csv'));
    for (const inv of inventario) {
      await client.query(
        `INSERT INTO inventario
          (sku, ubicacion, stock_registrado, stock_fisico, stock_minimo, tiempo_reposicion_dias, costo_promedio_cop, ultima_actualizacion_hoja, fecha_conteo_fisico, unidades_vendidas_jul_sep)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (sku) DO NOTHING`,
        [
          inv.sku,
          inv.ubicacion,
          toNum(inv.stock_registrado),
          toNum(inv.stock_fisico),
          toNum(inv.stock_minimo),
          toNum(inv.tiempo_reposicion_dias),
          toNum(inv.costo_promedio_cop),
          toDateOrNull(inv.ultima_actualizacion_hoja),
          toDateOrNull(inv.fecha_conteo_fisico),
          toNum(inv.unidades_vendidas_jul_sep),
        ]
      );
    }

    // 6. Clientes
    const clientes = parseCsvFile(path.join(DATA_DIR, 'clientes.csv'));
    for (const c of clientes) {
      await client.query(
        `INSERT INTO clientes
          (cliente_id, nombre, segmento, canal_preferido, ciudad, zona, fecha_registro, contacto, telefono, vehiculo_o_especialidad, condicion_pago, autoriza_tratamiento_datos, correo)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         ON CONFLICT (cliente_id) DO NOTHING`,
        [
          c.cliente_id,
          c.nombre,
          c.segmento,
          c.canal_preferido,
          c.ciudad,
          c.zona,
          toDateOrNull(c.fecha_registro),
          c.contacto,
          c.telefono,
          c.vehiculo_o_especialidad,
          c.condicion_pago,
          toBoolSiNo(c.autoriza_tratamiento_datos),
          `${c.cliente_id.toLowerCase()}@cliente.carsystem.test`,
        ]
      );
    }

    // 7. Histórico de cotizaciones (96 registros base)
    const cotizacionesHist = parseCsvFile(path.join(DATA_DIR, 'cotizaciones.csv'));
    for (const q of cotizacionesHist) {
      await client.query(
        `INSERT INTO cotizaciones_historico
          (cotizacion_id, fecha, cliente_id, sku, cantidad, canal, horas_respuesta, estado, motivo_perdida)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (cotizacion_id) DO NOTHING`,
        [
          q.cotizacion_id,
          toDateOrNull(q.fecha),
          q.cliente_id || null,
          q.sku || null,
          toNum(q.cantidad, 1),
          q.canal || null,
          q.horas_respuesta === '' ? null : toNum(q.horas_respuesta),
          q.estado,
          q.motivo_perdida || null,
        ]
      );
    }

    // 8. Ventas históricas
    const ventas = parseCsvFile(path.join(DATA_DIR, 'ventas.csv'));
    for (const v of ventas) {
      await client.query(
        `INSERT INTO ventas (venta_id, cotizacion_id, fecha, cliente_id, sku, cantidad, valor_cop, origen)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'historico')
         ON CONFLICT (venta_id) DO NOTHING`,
        [
          v.venta_id,
          v.cotizacion_id,
          toDateOrNull(v.fecha),
          v.cliente_id || null,
          v.sku,
          toNum(v.cantidad, 1),
          toNum(v.valor_cop),
        ]
      );
    }

    // 9. Campañas
    const campanas = parseCsvFile(path.join(DATA_DIR, 'campanas.csv'));
    for (const cmp of campanas) {
      await client.query(
        `INSERT INTO campanas
          (campana_id, nombre, canal, tipo, fecha_inicio, fecha_fin, objetivo_declarado, inversion_cop, publicaciones, alcance, interacciones, clics, mensajes_recibidos_plataforma, contactos_registrados, cotizaciones_con_origen, ventas_con_origen, valor_ventas_con_origen_cop, nota_medicion)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
         ON CONFLICT (campana_id) DO NOTHING`,
        [
          cmp.campana_id,
          cmp.nombre,
          cmp.canal,
          cmp.tipo,
          toDateOrNull(cmp.fecha_inicio),
          toDateOrNull(cmp.fecha_fin),
          cmp.objetivo_declarado,
          toNum(cmp.inversion_cop),
          toNum(cmp.publicaciones),
          toNum(cmp.alcance),
          toNum(cmp.interacciones),
          toNum(cmp.clics),
          toNum(cmp.mensajes_recibidos_plataforma),
          toNum(cmp.contactos_registrados),
          toNum(cmp.cotizaciones_con_origen),
          toNum(cmp.ventas_con_origen),
          toNum(cmp.valor_ventas_con_origen_cop),
          cmp.nota_medicion,
        ]
      );
    }

    // 10. Interacciones
    const interacciones = parseCsvFile(path.join(DATA_DIR, 'interacciones.csv'));
    for (const it of interacciones) {
      await client.query(
        `INSERT INTO interacciones
          (interaccion_id, fecha, hora_entrada, canal, cliente_id, origen_contacto, campana_id, asesor_id, motivo, cotizacion_id, sku_consultado, minutos_primera_respuesta, minutos_envio_precio, resultado)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (interaccion_id) DO NOTHING`,
        [
          it.interaccion_id,
          toDateOrNull(it.fecha),
          it.hora_entrada,
          it.canal,
          it.cliente_id || null,
          it.origen_contacto,
          it.campana_id || null,
          it.asesor_id,
          it.motivo,
          it.cotizacion_id || null,
          it.sku_consultado || null,
          it.minutos_primera_respuesta === '' ? null : toNum(it.minutos_primera_respuesta),
          it.minutos_envio_precio === '' ? null : toNum(it.minutos_envio_precio),
          it.resultado,
        ]
      );
    }

    // 11. PQR
    const pqrs = parseCsvFile(path.join(DATA_DIR, 'pqr.csv'));
    for (const pqr of pqrs) {
      await client.query(
        `INSERT INTO pqr
          (pqr_id, fecha, cliente_id, venta_id, cotizacion_id, sku, tipo, canal, descripcion, estado, dias_resolucion, responsable)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         ON CONFLICT (pqr_id) DO NOTHING`,
        [
          pqr.pqr_id,
          toDateOrNull(pqr.fecha),
          pqr.cliente_id || null,
          pqr.venta_id || null,
          pqr.cotizacion_id || null,
          pqr.sku || null,
          pqr.tipo,
          pqr.canal,
          pqr.descripcion,
          pqr.estado,
          pqr.dias_resolucion === '' ? null : toNum(pqr.dias_resolucion),
          pqr.responsable,
        ]
      );
    }

    // 12. Publicaciones
    const pubs = parseCsvFile(path.join(DATA_DIR, 'publicaciones.csv'));
    for (const pub of pubs) {
      await client.query(
        `INSERT INTO publicaciones
          (post_id, fecha, red, formato, tema, texto, campana_id, pagada, alcance, me_gusta, comentarios, compartidos, guardados, interacciones, clics_enlace, mensajes_directos)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         ON CONFLICT (post_id) DO NOTHING`,
        [
          pub.post_id,
          toDateOrNull(pub.fecha),
          pub.red,
          pub.formato,
          pub.tema,
          pub.texto,
          pub.campana_id || null,
          pub.pagada,
          toNum(pub.alcance),
          toNum(pub.me_gusta),
          toNum(pub.comentarios),
          toNum(pub.compartidos),
          toNum(pub.guardados),
          toNum(pub.interacciones),
          toNum(pub.clics_enlace),
          toNum(pub.mensajes_directos),
        ]
      );
    }

    // 13. Base de conocimiento inicial para Gemini (10 preguntas mínimas del expediente)
    const kbCount = await client.query('SELECT COUNT(*)::int AS total FROM base_conocimiento');
    if (kbCount.rows[0].total === 0) {
      const kbRows = [
        ['Garantía', '¿Qué garantía tienen los repuestos?', 'Todos los repuestos cuentan con garantía según la ficha técnica del SKU (entre 3 y 12 meses) por defectos de fabricación.'],
        ['Tiempos', '¿Cuánto tarda la reposición cuando no hay existencias?', 'El tiempo de reposición depende del SKU (entre 2 y 7 días hábiles); un asesor confirmará fecha exacta y precio.'],
        ['Pagos', '¿Qué condiciones de pago manejan?', 'Manejamos pago de contado para particulares y crédito a 30 días para talleres aprobados con cupo vigente.'],
        ['Política IA', '¿Puede la IA dar precios o descuentos especiales?', 'No. El precio oficial solo lo calcula la regla automática con existencias o lo confirma un asesor comercial autorizado.'],
        ['Vigencia', '¿Cuánto tiempo es válido el precio de una cotización?', 'Las cotizaciones emitidas tienen una vigencia estándar de 15 días calendario a partir de la respuesta oficial.'],
        ['Compatibilidad', '¿Cómo verifico si un repuesto sirve para mi vehículo?', 'Consulta la compatibilidad por marca, línea y año en la ficha del catálogo o indica placa/referencia OEM al solicitar cotización.'],
        ['Entregas', '¿Hacen envíos a domicilio o entrega en taller?', 'Sí, despachamos el mismo día en el Área Metropolitana para referencias con stock físico disponible y envíos nacionales en 24-48 h.'],
        ['Descuentos', '¿Tienen descuentos por volumen o para talleres recurrentes?', 'Los descuentos vigentes dependen de la política configurada por Gerencia y del segmento del cliente, respetando siempre el margen mínimo del 20%.'],
        ['Garantías y PQR', '¿Cómo radico una petición, queja o solicitud de garantía?', 'Puedes registrar tu PQR indicando el número de cotización o venta, motivo y evidencia para seguimiento inmediato por un asesor.'],
        ['Privacidad', '¿Cómo manejan mis datos personales y mensajes de seguimiento?', 'Cumplimos la Ley 1581: solicitamos consentimiento explícito, la autorización de seguimiento es opcional y puedes darte de baja en cualquier momento (máx. 2 mensajes).'],
      ];
      for (const [categoria, pregunta, respuesta] of kbRows) {
        await client.query(
          'INSERT INTO base_conocimiento (categoria, pregunta, respuesta, activo) VALUES ($1, $2, $3, TRUE)',
          [categoria, pregunta, respuesta]
        );
      }
    }

    await client.query('COMMIT');
    console.log('[seed] Datos iniciales cargados correctamente');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[seed] Error:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
