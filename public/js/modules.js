import { api } from './api.js';
import { esc, cop, fmtDate, toast, openModal, closeModal, confirmAction, paginate, renderPagination } from './ui.js';

function loadingHtml() {
  return '<div class="loading-state">Cargando datos desde PostgreSQL...</div>';
}

function emptyHtml(msg = 'No hay registros para mostrar.') {
  return `<div class="empty-state">${esc(msg)}</div>`;
}

// 1. DASHBOARD
export async function renderDashboard(container, ctx) {
  container.innerHTML = loadingHtml();
  const data = await api('/api/indicadores');
  const h = data.linea_base_historico || {};
  const o = data.operacion_actual || {};
  const inv = data.inventario_resumen || {};
  const cg = data.conteos_generales || {};
  const alerts = data.alertas_inventario || [];
  const activity = data.actividad_reciente || [];
  const campanas = data.campanas_roas || [];

  const maxRoas = Math.max(1, ...campanas.map((c) => Number(c.roas || 0)));

  container.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Productos / Stock Físico</div>
        <div class="kpi-value">${inv.total_productos || 0} SKUs</div>
        <div class="kpi-sub">${inv.total_stock_fisico || 0} unid. físicas (${inv.productos_stock_bajo || 0} en alerta)</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Clientes Registrados</div>
        <div class="kpi-value">${cg.total_clientes || 0}</div>
        <div class="kpi-sub">PQR abiertas: ${cg.pqr_abiertas || 0}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Cotizaciones Operativas</div>
        <div class="kpi-value">${o.en_bandeja || 0} en bandeja</div>
        <div class="kpi-sub">Respondidas: ${o.respondidas || 0} &middot; Total: ${o.total || 0}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Ventas Totales</div>
        <div class="kpi-value">${cg.total_ventas || 0}</div>
        <div class="kpi-sub">${cop(cg.valor_total_ventas_cop)}</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">Indicadores Comerciales (Línea Base vs Operación Actual)</h2>
        </div>
        <div class="bar-row">
          <div class="bar-meta"><span>Mediana Respuesta Histórica (${h.total || 0} base)</span><strong>${h.mediana_horas_respuesta || 0} h</strong></div>
          <div class="bar-track"><div class="bar-fill" style="width:100%"></div></div>
        </div>
        <div class="bar-row">
          <div class="bar-meta"><span>Mediana Respuesta Actual (${o.total || 0} nuevas)</span><strong>${o.mediana_horas_respuesta ?? 0} h</strong></div>
          <div class="bar-track"><div class="bar-fill success" style="width:${Math.min(100, ((Number(o.mediana_horas_respuesta || 0)) / Math.max(0.1, Number(h.mediana_horas_respuesta || 4))) * 100)}%"></div></div>
        </div>
        <div class="bar-row">
          <div class="bar-meta"><span>Tasa de Cierre (Base ${h.tasa_cierre_pct || 0}% vs Actual)</span><strong>${o.tasa_cierre_pct || 0}%</strong></div>
          <div class="bar-track"><div class="bar-fill info" style="width:${Math.min(100, Number(o.tasa_cierre_pct || 0))}%"></div></div>
        </div>
        <div class="bar-row">
          <div class="bar-meta"><span>Respuestas Automáticas / Con Canal</span><strong>${o.pct_respuestas_automaticas || 0}% / ${o.pct_con_canal || 0}%</strong></div>
          <div class="bar-track"><div class="bar-fill success" style="width:${Math.min(100, Number(o.pct_con_canal || 0))}%"></div></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h2 class="card-title">ROAS por Campaña</h2>
        </div>
        ${campanas.length === 0 ? emptyHtml('Sin campañas registradas.') : campanas.map((c) => `
          <div class="bar-row">
            <div class="bar-meta"><span>${esc(c.campana_id)} · ${esc(c.nombre)}</span><strong>${c.roas}x</strong></div>
            <div class="bar-track"><div class="bar-fill info" style="width:${Math.min(100, (Number(c.roas) / maxRoas) * 100)}%"></div></div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">Alertas de Inventario (Stock &le; Mínimo)</h2>
        </div>
        ${alerts.length === 0 ? emptyHtml('Sin alertas de stock bajo.') : `
          <div class="table-wrap"><table><thead><tr><th>SKU</th><th>Producto</th><th>Físico</th><th>Mínimo</th></tr></thead><tbody>
            ${alerts.map((a) => `<tr><td><code>${esc(a.sku)}</code></td><td>${esc(a.producto)}</td><td><span class="pill pill-danger">${a.stock_fisico}</span></td><td>${a.stock_minimo}</td></tr>`).join('')}
          </tbody></table></div>
        `}
      </div>

      <div class="card">
        <div class="card-head">
          <h2 class="card-title">Actividad Reciente (Auditoría)</h2>
        </div>
        ${activity.length === 0 ? emptyHtml('Sin actividad registrada aún.') : `
          <div class="table-wrap"><table><thead><tr><th>Acción</th><th>Entidad</th><th>Usuario</th><th>Fecha</th></tr></thead><tbody>
            ${activity.map((a) => `<tr><td><strong>${esc(a.accion)}</strong></td><td>${esc(a.entidad)} (${esc(a.entidad_id)})</td><td>${esc(a.usuario_correo)}</td><td>${fmtDate(a.creado_en)}</td></tr>`).join('')}
          </tbody></table></div>
        `}
      </div>
    </div>

    ${ctx.user.rol === 'gerencia' && data.cartera_por_segmento ? `
      <div class="card">
        <div class="card-head"><h2 class="card-title">Cartera por Segmento (Solo Gerencia)</h2></div>
        <div class="table-wrap"><table><thead><tr><th>Segmento</th><th>Clientes</th><th>Total Ventas</th><th>Última Compra</th></tr></thead><tbody>
          ${data.cartera_por_segmento.map((s) => `<tr><td>${esc(s.segmento)}</td><td>${s.clientes}</td><td>${cop(s.total_ventas_cop)}</td><td>${fmtDate(s.ultima_compra)}</td></tr>`).join('')}
        </tbody></table></div>
      </div>
    ` : ''}
  `;
}

// 2. PRODUCTOS
export async function renderProductos(container, ctx) {
  container.innerHTML = `
    <div class="card">
      <div class="card-head">
        <h2 class="card-title">Catálogo de Productos</h2>
      </div>
      <form id="prodFilterForm" class="toolbar">
        <input type="text" id="fQ" placeholder="Buscar SKU, nombre, marca..." value="${esc(ctx.search || '')}" />
        <input type="text" id="fMarca" placeholder="Marca" />
        <input type="text" id="fCat" placeholder="Categoría" />
        <input type="text" id="fComp" placeholder="Compatibilidad / Año" />
        <button type="submit" class="btn btn-primary">Filtrar</button>
      </form>
      <div id="prodTableBox">${loadingHtml()}</div>
    </div>
  `;

  let page = 1;
  async function load() {
    const params = new URLSearchParams();
    const q = container.querySelector('#fQ').value;
    const marca = container.querySelector('#fMarca').value;
    const categoria = container.querySelector('#fCat').value;
    const compatibilidad = container.querySelector('#fComp').value;
    if (q) params.set('q', q);
    if (marca) params.set('marca', marca);
    if (categoria) params.set('categoria', categoria);
    if (compatibilidad) params.set('compatibilidad', compatibilidad);

    const { productos } = await api(`/api/productos?${params.toString()}`);
    const box = container.querySelector('#prodTableBox');
    if (productos.length === 0) {
      box.innerHTML = emptyHtml('No se encontraron productos con esos filtros.');
      return;
    }
    const meta = paginate(productos, page, 10);
    box.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>SKU</th><th>Producto</th><th>Categoría</th><th>Marca</th><th>Precio</th><th>Stock</th><th>Acción</th></tr></thead>
        <tbody>
          ${meta.slice.map((p) => `
            <tr>
              <td><code>${esc(p.sku)}</code></td>
              <td><strong>${esc(p.producto)}</strong><br/><span class="muted">${esc(p.compatibilidad || '')}</span></td>
              <td>${esc(p.categoria)}</td>
              <td>${esc(p.marca)}</td>
              <td>${cop(p.precio_cop)}</td>
              <td><span class="pill ${p.stock_fisico > 0 ? 'pill-success' : 'pill-danger'}">${p.stock_fisico}</span></td>
              <td><button class="btn btn-secondary btn-sm" data-ficha="${esc(p.sku)}">Ficha técnica</button></td>
            </tr>
          `).join('')}
        </tbody>
      </table></div>
    `;
    renderPagination(box, meta, (p) => { page = p; load(); });
    box.querySelectorAll('[data-ficha]').forEach((b) => {
      b.addEventListener('click', () => openProductModal(b.dataset.ficha, ctx, load));
    });
  }

  container.querySelector('#prodFilterForm').addEventListener('submit', (e) => {
    e.preventDefault();
    page = 1;
    load();
  });
  await load();
}

async function openProductModal(sku, ctx, onUpdated) {
  const { producto } = await api(`/api/productos/${encodeURIComponent(sku)}`);
  const isGerencia = ctx.user.rol === 'gerencia';
  const body = openModal(`Ficha Técnica — ${producto.sku}`, `
    <div class="form-grid">
      <div><strong>Producto:</strong><br/>${esc(producto.producto)}</div>
      <div><strong>Categoría / Marca:</strong><br/>${esc(producto.categoria)} &middot; ${esc(producto.marca)}</div>
      <div><strong>Ref. Fabricante:</strong><br/>${esc(producto.referencia_fabricante || 'N/A')}</div>
      <div><strong>Garantía / Proveedor:</strong><br/>${producto.garantia_meses} meses &middot; ${esc(producto.proveedor)}</div>
      <div class="full-span"><strong>Compatibilidad:</strong><br/>${esc(producto.compatibilidad || 'N/A')}</div>
      <div class="full-span"><strong>Especificación:</strong><br/>${esc(producto.especificacion || 'N/A')}</div>
      <div><strong>Precio de venta:</strong><br/>${cop(producto.precio_cop)}</div>
      <div><strong>Stock físico disponible:</strong><br/>${producto.stock_fisico} unidades</div>
      ${isGerencia ? `
        <div><strong>Costo promedio (Gerencia):</strong><br/>${cop(producto.costo_promedio_cop)}</div>
        <div><strong>Margen bruto actual:</strong><br/>${(Number(producto.margen_bruto) * 100).toFixed(1)}%</div>
        <div class="full-span" style="border-top:1px solid var(--border);padding-top:0.85rem;">
          <label>Actualizar precio de venta (COP)
            <div class="toolbar" style="margin:0.35rem 0 0;">
              <input type="number" id="modalNewPrice" value="${producto.precio_cop}" />
              <button type="button" id="modalSavePrice" class="btn btn-primary">Guardar Precio</button>
            </div>
          </label>
        </div>
      ` : ''}
    </div>
  `);

  if (isGerencia) {
    body.querySelector('#modalSavePrice').addEventListener('click', async () => {
      const nuevo = Number(body.querySelector('#modalNewPrice').value);
      try {
        await api(`/api/productos/${encodeURIComponent(sku)}/precio`, {
          method: 'PATCH',
          body: JSON.stringify({ precio_cop: nuevo }),
        });
        toast('Precio actualizado y registrado en auditoría', 'success');
        closeModal();
        await onUpdated();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }
}

// 3. INVENTARIO
export async function renderInventario(container, ctx) {
  container.innerHTML = `<div class="card"><div class="card-head"><h2 class="card-title">Control de Inventario y Existencias</h2></div><div id="invBox">${loadingHtml()}</div></div>`;
  const { inventario } = await api('/api/inventario');
  const box = container.querySelector('#invBox');
  const isGerencia = ctx.user.rol === 'gerencia';
  const filtered = ctx.search
    ? inventario.filter((i) => `${i.sku} ${i.producto} ${i.ubicacion}`.toLowerCase().includes(ctx.search.toLowerCase()))
    : inventario;

  if (filtered.length === 0) {
    box.innerHTML = emptyHtml('No hay registros de inventario.');
    return;
  }

  box.innerHTML = `
    <div class="table-wrap"><table>
      <thead><tr><th>SKU</th><th>Producto</th><th>Ubicación</th><th>Registrado</th><th>Físico</th><th>Diferencia</th><th>Mínimo</th>${isGerencia ? '<th>Costo Prom.</th>' : ''}<th>Estado</th></tr></thead>
      <tbody>
        ${filtered.map((i) => `
          <tr>
            <td><code>${esc(i.sku)}</code></td>
            <td>${esc(i.producto)}</td>
            <td>${esc(i.ubicacion || '-')}</td>
            <td>${i.stock_registrado}</td>
            <td><strong>${i.stock_fisico}</strong></td>
            <td>${i.diferencia}</td>
            <td>${i.stock_minimo}</td>
            ${isGerencia ? `<td>${cop(i.costo_promedio_cop)}</td>` : ''}
            <td>${i.alerta_stock_bajo ? '<span class="pill pill-danger">Stock bajo</span>' : '<span class="pill pill-success">Normal</span>'}</td>
          </tr>
        `).join('')}
      </tbody>
    </table></div>
  `;
}

// 4. CLIENTES
export async function renderClientes(container, ctx) {
  container.innerHTML = `
    <div class="card">
      <div class="card-head">
        <h2 class="card-title">Gestión de Clientes</h2>
        <button class="btn btn-primary" id="newClientBtn">Nuevo Cliente</button>
      </div>
      <div id="clientsBox">${loadingHtml()}</div>
    </div>
  `;

  let page = 1;
  async function load() {
    const { clientes } = await api('/api/clientes');
    const filtered = ctx.search
      ? clientes.filter((c) => `${c.cliente_id} ${c.nombre} ${c.segmento} ${c.ciudad}`.toLowerCase().includes(ctx.search.toLowerCase()))
      : clientes;
    const box = container.querySelector('#clientsBox');
    if (filtered.length === 0) {
      box.innerHTML = emptyHtml('No hay clientes registrados.');
      return;
    }
    const meta = paginate(filtered, page, 10);
    box.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>Nombre</th><th>Segmento</th><th>Ciudad / Zona</th><th>Canal</th><th>Pago</th><th>Ley 1581</th><th>Acciones</th></tr></thead>
        <tbody>
          ${meta.slice.map((c) => `
            <tr>
              <td><code>${esc(c.cliente_id)}</code></td>
              <td><strong>${esc(c.nombre)}</strong><br/><span class="muted">${esc(c.contacto || '')}</span></td>
              <td>${esc(c.segmento)}</td>
              <td>${esc(c.ciudad || '-')} / ${esc(c.zona || '-')}</td>
              <td>${esc(c.canal_preferido || '-')}</td>
              <td>${esc(c.condicion_pago || '-')}</td>
              <td>${c.autoriza_tratamiento_datos ? '<span class="pill pill-success">Sí</span>' : '<span class="pill pill-warning">No</span>'}</td>
              <td><button class="btn btn-secondary btn-sm" data-cficha="${esc(c.cliente_id)}">Ver ficha</button></td>
            </tr>
          `).join('')}
        </tbody>
      </table></div>
    `;
    renderPagination(box, meta, (p) => { page = p; load(); });
    box.querySelectorAll('[data-cficha]').forEach((b) => {
      b.addEventListener('click', () => openClientModal(b.dataset.cficha));
    });
  }

  container.querySelector('#newClientBtn').addEventListener('click', () => {
    const body = openModal('Registrar Cliente', `
      <form id="newClientForm" class="form-grid">
        <label>Nombre / Taller *<input type="text" id="cNombre" required /></label>
        <label>Segmento *<select id="cSegmento" required><option value="Taller">Taller</option><option value="Particular">Particular</option></select></label>
        <label>Canal preferido<select id="cCanal"><option value="WhatsApp">WhatsApp</option><option value="Teléfono">Teléfono</option><option value="Correo">Correo</option></select></label>
        <label>Ciudad<input type="text" id="cCiudad" /></label>
        <label>Teléfono<input type="text" id="cTel" /></label>
        <label>Condición de pago<select id="cPago"><option value="Contado">Contado</option><option value="Crédito 30 días">Crédito 30 días</option></select></label>
        <label class="checkbox-line full-span"><input type="checkbox" id="cLey1581" required /> Autoriza tratamiento de datos (Ley 1581) *</label>
        <div class="full-span"><button type="submit" class="btn btn-primary">Guardar Cliente</button></div>
      </form>
    `);
    body.querySelector('#newClientForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/clientes', {
          method: 'POST',
          body: JSON.stringify({
            nombre: body.querySelector('#cNombre').value,
            segmento: body.querySelector('#cSegmento').value,
            canal_preferido: body.querySelector('#cCanal').value,
            ciudad: body.querySelector('#cCiudad').value,
            telefono: body.querySelector('#cTel').value,
            condicion_pago: body.querySelector('#cPago').value,
            autoriza_tratamiento_datos: body.querySelector('#cLey1581').checked,
          }),
        });
        toast('Cliente registrado en PostgreSQL', 'success');
        closeModal();
        await load();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });

  await load();
}

async function openClientModal(clienteId) {
  const data = await api(`/api/clientes/${encodeURIComponent(clienteId)}`);
  const c = data.cliente;
  openModal(`Ficha de Cliente — ${c.cliente_id}`, `
    <div class="form-grid" style="margin-bottom:1rem;">
      <div><strong>Nombre:</strong><br/>${esc(c.nombre)}</div>
      <div><strong>Segmento:</strong><br/>${esc(c.segmento)} (${esc(c.condicion_pago || 'Contado')})</div>
      <div><strong>Contacto:</strong><br/>${esc(c.contacto || '-')} &middot; ${esc(c.telefono || '-')}</div>
      <div><strong>Ubicación:</strong><br/>${esc(c.ciudad || '-')} / ${esc(c.zona || '-')}</div>
    </div>
    <h4>Interacciones (${data.interacciones.length})</h4>
    ${data.interacciones.length === 0 ? '<p class="muted">Sin interacciones registradas.</p>' : `
      <div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Canal</th><th>Motivo</th><th>Resultado</th></tr></thead><tbody>
        ${data.interacciones.slice(0, 5).map((i) => `<tr><td>${fmtDate(i.fecha)}</td><td>${esc(i.canal)}</td><td>${esc(i.motivo)}</td><td>${esc(i.resultado)}</td></tr>`).join('')}
      </tbody></table></div>
    `}
    <h4 style="margin-top:1rem;">Cotizaciones (${data.cotizaciones.length}) &middot; Ventas (${data.ventas.length})</h4>
  `);
}

// 5. COTIZACIONES
export async function renderCotizaciones(container, ctx) {
  container.innerHTML = `
    <div class="card">
      <div class="card-head">
        <h2 class="card-title">Gestión de Cotizaciones</h2>
        <button class="btn btn-primary" id="newQuoteBtn">Nueva Cotización</button>
      </div>
      <div id="quotesBox">${loadingHtml()}</div>
    </div>
  `;

  let page = 1;
  const canManage = ctx.user.rol === 'asesor' || ctx.user.rol === 'gerencia';

  async function load() {
    const { cotizaciones } = await api('/api/cotizaciones');
    const filtered = ctx.search
      ? cotizaciones.filter((q) => `${q.id_cotizacion} ${q.cliente_nombre} ${q.sku} ${q.estado}`.toLowerCase().includes(ctx.search.toLowerCase()))
      : cotizaciones;
    const box = container.querySelector('#quotesBox');
    if (filtered.length === 0) {
      box.innerHTML = emptyHtml('No hay cotizaciones registradas.');
      return;
    }
    const meta = paginate(filtered, page, 10);
    box.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>Cliente</th><th>SKU / Cant.</th><th>Existencias</th><th>Precio</th><th>Vigencia</th><th>Estado</th><th>IA (Make/Gemini)</th><th>Acciones</th></tr></thead>
        <tbody>
          ${meta.slice.map((q) => {
            const closed = q.estado === 'Ganada' || q.estado === 'Perdida';
            const pill = q.estado === 'Ganada' ? 'pill-success' : q.estado === 'Perdida' ? 'pill-danger' : q.estado === 'Respondida' ? 'pill-info' : 'pill-warning';
            return `
              <tr>
                <td><code>${esc(q.id_cotizacion)}</code></td>
                <td><strong>${esc(q.cliente_nombre)}</strong><br/><span class="muted">${esc(q.tipo_cliente)} &middot; ${esc(q.canal)}</span></td>
                <td><code>${esc(q.sku)}</code> &times; ${q.cantidad}</td>
                <td>${q.tiene_existencias ? '<span class="pill pill-success">Rama A</span>' : '<span class="pill pill-warning">Rama B</span>'}</td>
                <td>${q.precio_cotizado ? cop(q.precio_cotizado) : '<span class="muted">Pendiente</span>'}</td>
                <td>${fmtDate(q.vigencia_hasta)}</td>
                <td><span class="pill ${pill}">${esc(q.estado)}</span></td>
                <td>${q.urgencia ? `<strong>${esc(q.urgencia)}</strong><br/><span class="muted">${esc((q.borrador_ia || '').slice(0, 50))}</span>` : '-'}</td>
                <td>
                  ${canManage && !closed ? `
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                      <button class="btn btn-secondary btn-sm" data-resp="${esc(q.id_cotizacion)}">Precio</button>
                      <button class="btn btn-primary btn-sm" data-win="${esc(q.id_cotizacion)}">Ganada</button>
                      <button class="btn btn-danger btn-sm" data-lose="${esc(q.id_cotizacion)}">Perdida</button>
                    </div>
                  ` : `<span class="muted">${esc(q.motivo_cierre || '-')}</span>`}
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table></div>
    `;
    renderPagination(box, meta, (p) => { page = p; load(); });

    box.querySelectorAll('[data-resp]').forEach((b) => {
      b.addEventListener('click', () => {
        const body = openModal(`Confirmar Precio — ${b.dataset.resp}`, `
          <form id="respForm" class="form-stack">
            <label>Precio unitario confirmado (COP) *<input type="number" id="rPrecio" required min="1" /></label>
            <button type="submit" class="btn btn-primary">Confirmar y Enviar Respuesta</button>
          </form>
        `);
        body.querySelector('#respForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            await api(`/api/cotizaciones/${encodeURIComponent(b.dataset.resp)}/responder`, {
              method: 'PATCH',
              body: JSON.stringify({ precio_cotizado: Number(body.querySelector('#rPrecio').value) }),
            });
            toast('Cotización respondida', 'success');
            closeModal();
            await load();
          } catch (err) { toast(err.message, 'error'); }
        });
      });
    });

    box.querySelectorAll('[data-win]').forEach((b) => {
      b.addEventListener('click', () => openCloseModal(b.dataset.win, 'Ganada', load));
    });
    box.querySelectorAll('[data-lose]').forEach((b) => {
      b.addEventListener('click', () => openCloseModal(b.dataset.lose, 'Perdida', load));
    });
  }

  container.querySelector('#newQuoteBtn').addEventListener('click', async () => {
    const [{ productos }, clientesResp] = await Promise.all([
      api('/api/productos'),
      canManage ? api('/api/clientes') : Promise.resolve({ clientes: [] }),
    ]);
    const body = openModal('Nueva Solicitud de Cotización', `
      <form id="newQuoteForm" class="form-grid">
        <label>Producto (SKU) *
          <select id="nqSku" required>
            <option value="">Seleccione SKU...</option>
            ${productos.map((p) => `<option value="${esc(p.sku)}">${esc(p.sku)} — ${esc(p.producto)} (Stock: ${p.stock_fisico})</option>`).join('')}
          </select>
        </label>
        <label>Cantidad *<input type="number" id="nqCant" min="1" value="1" required /></label>
        ${clientesResp.clientes.length > 0 ? `
          <label class="full-span">Cliente existente (opcional)
            <select id="nqClienteId">
              <option value="">-- Ingresar manualmente --</option>
              ${clientesResp.clientes.map((c) => `<option value="${esc(c.cliente_id)}" data-nombre="${esc(c.nombre)}" data-seg="${esc(c.segmento)}" data-mail="${esc(c.correo || '')}">${esc(c.cliente_id)} — ${esc(c.nombre)} (${esc(c.segmento)})</option>`).join('')}
            </select>
          </label>
        ` : ''}
        <label>Nombre cliente *<input type="text" id="nqNombre" required /></label>
        <label>Correo cliente *<input type="email" id="nqCorreo" required /></label>
        <label>Tipo cliente *<select id="nqTipo" required><option value="Taller">Taller</option><option value="Particular">Particular</option></select></label>
        <label>Canal *<select id="nqCanal" required><option value="">Seleccione...</option><option value="WhatsApp">WhatsApp</option><option value="Instagram">Instagram</option><option value="Teléfono">Teléfono</option><option value="Correo">Correo</option><option value="Web">Web</option></select></label>
        <label class="checkbox-line full-span"><input type="checkbox" id="nqLey" /> Acepto tratamiento de datos personales (Ley 1581) *</label>
        <label class="checkbox-line full-span"><input type="checkbox" id="nqSeg" /> Autorizo seguimiento automático (opcional, máx. 2 mensajes)</label>
        <div class="full-span"><button type="submit" class="btn btn-primary">Registrar Cotización</button></div>
      </form>
    `);

    const selClient = body.querySelector('#nqClienteId');
    if (selClient) {
      selClient.addEventListener('change', () => {
        const opt = selClient.selectedOptions[0];
        if (!opt.value) return;
        body.querySelector('#nqNombre').value = opt.dataset.nombre || '';
        body.querySelector('#nqCorreo').value = opt.dataset.mail || '';
        body.querySelector('#nqTipo').value = opt.dataset.seg || 'Particular';
      });
    }

    body.querySelector('#newQuoteForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const { cotizacion } = await api('/api/cotizaciones', {
          method: 'POST',
          body: JSON.stringify({
            cliente_id: selClient ? (selClient.value || null) : null,
            sku: body.querySelector('#nqSku').value,
            cantidad: Number(body.querySelector('#nqCant').value),
            cliente_nombre: body.querySelector('#nqNombre').value,
            cliente_correo: body.querySelector('#nqCorreo').value,
            tipo_cliente: body.querySelector('#nqTipo').value,
            canal: body.querySelector('#nqCanal').value,
            autorizacion_ley_1581: body.querySelector('#nqLey').checked,
            autoriza_seguimiento: body.querySelector('#nqSeg').checked,
          }),
        });
        toast(
          cotizacion.tiene_existencias
            ? `Rama A: ${cotizacion.id_cotizacion} respondida en segundos`
            : `Rama B: ${cotizacion.id_cotizacion} enviada a bandeja`,
          'success'
        );
        closeModal();
        await load();
      } catch (err) { toast(err.message, 'error'); }
    });
  });

  await load();
}

function openCloseModal(id, estado, onDone) {
  const body = openModal(`Cerrar Cotización ${id} como ${estado}`, `
    <form id="closeQForm" class="form-stack">
      <label>Motivo de cierre (obligatorio) *
        <input type="text" id="cqMotivo" required placeholder="${estado === 'Ganada' ? 'Cliente aceptó precio y vigencia' : 'Precio fuera de presupuesto'}" />
      </label>
      <button type="submit" class="btn ${estado === 'Ganada' ? 'btn-primary' : 'btn-danger'}">Confirmar Cierre (${estado})</button>
    </form>
  `);
  body.querySelector('#closeQForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api(`/api/cotizaciones/${encodeURIComponent(id)}/cerrar`, {
        method: 'POST',
        body: JSON.stringify({ estado, motivo_cierre: body.querySelector('#cqMotivo').value }),
      });
      toast(`Cotización ${id} cerrada como ${estado}`, 'success');
      closeModal();
      await onDone();
    } catch (err) { toast(err.message, 'error'); }
  });
}

// 6. VENTAS
export async function renderVentas(container, ctx) {
  container.innerHTML = `<div class="card"><div class="card-head"><h2 class="card-title">Registro e Historial de Ventas</h2></div><div id="ventasBox">${loadingHtml()}</div></div>`;
  const { ventas } = await api('/api/ventas');
  const filtered = ctx.search
    ? ventas.filter((v) => `${v.venta_id} ${v.sku} ${v.nombre_cliente || ''}`.toLowerCase().includes(ctx.search.toLowerCase()))
    : ventas;
  const box = container.querySelector('#ventasBox');
  if (filtered.length === 0) { box.innerHTML = emptyHtml('No hay ventas registradas.'); return; }
  let page = 1;
  const draw = () => {
    const meta = paginate(filtered, page, 10);
    box.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>ID Venta</th><th>Cotización</th><th>Fecha</th><th>Cliente</th><th>SKU / Producto</th><th>Cant.</th><th>Valor COP</th><th>Origen</th></tr></thead>
        <tbody>
          ${meta.slice.map((v) => `
            <tr>
              <td><code>${esc(v.venta_id)}</code></td>
              <td>${esc(v.cotizacion_id || '-')}</td>
              <td>${fmtDate(v.fecha)}</td>
              <td>${esc(v.nombre_cliente || v.cliente_id || '-')}</td>
              <td><code>${esc(v.sku)}</code> ${esc(v.nombre_producto || '')}</td>
              <td>${v.cantidad}</td>
              <td><strong>${cop(v.valor_cop)}</strong></td>
              <td><span class="pill ${v.origen === 'operacion' ? 'pill-success' : 'pill-neutral'}">${esc(v.origen)}</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table></div>
    `;
    renderPagination(box, meta, (p) => { page = p; draw(); });
  };
  draw();
}

// 7. CAMPAÑAS
export async function renderCampanas(container) {
  container.innerHTML = `<div class="card"><div class="card-head"><h2 class="card-title">Campañas Comerciales y ROAS</h2></div><div id="cmpBox">${loadingHtml()}</div></div>`;
  const { campanas } = await api('/api/campanas');
  const box = container.querySelector('#cmpBox');
  if (campanas.length === 0) { box.innerHTML = emptyHtml('Sin campañas registradas.'); return; }
  box.innerHTML = `
    <div class="table-wrap"><table>
      <thead><tr><th>ID</th><th>Campaña</th><th>Canal</th><th>Fechas</th><th>Inversión</th><th>Cotiz. / Ventas</th><th>Valor Ventas</th><th>ROAS</th></tr></thead>
      <tbody>
        ${campanas.map((c) => `
          <tr>
            <td><code>${esc(c.campana_id)}</code></td>
            <td><strong>${esc(c.nombre)}</strong><br/><span class="muted">${esc(c.objetivo_declarado || '')}</span></td>
            <td>${esc(c.canal)}</td>
            <td>${fmtDate(c.fecha_inicio)} a ${fmtDate(c.fecha_fin)}</td>
            <td>${cop(c.inversion_cop)}</td>
            <td>${c.cotizaciones_con_origen} / ${c.ventas_con_origen}</td>
            <td>${cop(c.valor_ventas_con_origen_cop)}</td>
            <td><span class="pill ${Number(c.roas) >= 1 ? 'pill-success' : 'pill-warning'}">${c.roas}x</span></td>
          </tr>
        `).join('')}
      </tbody>
    </table></div>
  `;
}

// 8. INTERACCIONES
export async function renderInteracciones(container) {
  container.innerHTML = `
    <div class="card">
      <div class="card-head">
        <h2 class="card-title">Historial y Registro de Interacciones</h2>
        <button class="btn btn-primary" id="newIntBtn">Registrar Interacción</button>
      </div>
      <div id="intBox">${loadingHtml()}</div>
    </div>
  `;
  let page = 1;
  async function load() {
    const { interacciones } = await api('/api/interacciones');
    const box = container.querySelector('#intBox');
    if (interacciones.length === 0) { box.innerHTML = emptyHtml('Sin interacciones.'); return; }
    const meta = paginate(interacciones, page, 10);
    box.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>Fecha</th><th>Canal</th><th>Cliente</th><th>Motivo</th><th>SKU</th><th>Resultado</th></tr></thead>
        <tbody>
          ${meta.slice.map((i) => `
            <tr>
              <td><code>${esc(i.interaccion_id)}</code></td>
              <td>${fmtDate(i.fecha)} ${esc(i.hora_entrada || '')}</td>
              <td>${esc(i.canal)}</td>
              <td>${esc(i.nombre_cliente || i.cliente_id || 'No registrado')}</td>
              <td>${esc(i.motivo)}</td>
              <td>${esc(i.sku_consultado || '-')}</td>
              <td>${esc(i.resultado)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table></div>
    `;
    renderPagination(box, meta, (p) => { page = p; load(); });
  }

  container.querySelector('#newIntBtn').addEventListener('click', () => {
    const body = openModal('Registrar Interacción', `
      <form id="newIntForm" class="form-grid">
        <label>Canal *<select id="iCanal" required><option value="WhatsApp">WhatsApp</option><option value="Instagram">Instagram</option><option value="Teléfono">Teléfono</option><option value="Correo">Correo</option></select></label>
        <label>ID Cliente (opcional)<input type="text" id="iCli" placeholder="C001" /></label>
        <label>SKU Consultado (opcional)<input type="text" id="iSku" placeholder="FR-101" /></label>
        <label>Motivo *<input type="text" id="iMot" required /></label>
        <label class="full-span">Resultado *<input type="text" id="iRes" required /></label>
        <div class="full-span"><button type="submit" class="btn btn-primary">Guardar</button></div>
      </form>
    `);
    body.querySelector('#newIntForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/interacciones', {
          method: 'POST',
          body: JSON.stringify({
            canal: body.querySelector('#iCanal').value,
            cliente_id: body.querySelector('#iCli').value || null,
            sku_consultado: body.querySelector('#iSku').value || null,
            motivo: body.querySelector('#iMot').value,
            resultado: body.querySelector('#iRes').value,
          }),
        });
        toast('Interacción guardada', 'success');
        closeModal();
        await load();
      } catch (err) { toast(err.message, 'error'); }
    });
  });

  await load();
}

// 9. PQR
export async function renderPqr(container) {
  container.innerHTML = `
    <div class="card">
      <div class="card-head">
        <h2 class="card-title">Gestión de PQR (Peticiones, Quejas y Reclamos)</h2>
        <button class="btn btn-primary" id="newPqrBtn">Registrar PQR</button>
      </div>
      <div id="pqrBox">${loadingHtml()}</div>
    </div>
  `;

  async function load() {
    const { pqr } = await api('/api/pqr');
    const box = container.querySelector('#pqrBox');
    if (pqr.length === 0) { box.innerHTML = emptyHtml('No hay PQR registradas.'); return; }
    box.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>Fecha</th><th>Tipo</th><th>Cliente</th><th>Descripción</th><th>Estado</th><th>Acción</th></tr></thead>
        <tbody>
          ${pqr.map((p) => `
            <tr>
              <td><code>${esc(p.pqr_id)}</code></td>
              <td>${fmtDate(p.fecha)}</td>
              <td>${esc(p.tipo)}</td>
              <td>${esc(p.nombre_cliente || p.cliente_id || '-')}</td>
              <td>${esc(p.descripcion)}</td>
              <td><span class="pill ${p.estado === 'Cerrada' ? 'pill-success' : 'pill-warning'}">${esc(p.estado)}</span></td>
              <td>${p.estado !== 'Cerrada' ? `<button class="btn btn-secondary btn-sm" data-close-pqr="${esc(p.pqr_id)}">Cerrar</button>` : `${p.dias_resolucion ?? 0} días`}</td>
            </tr>
          `).join('')}
        </tbody>
      </table></div>
    `;
    box.querySelectorAll('[data-close-pqr]').forEach((b) => {
      b.addEventListener('click', () => confirmAction('Cerrar PQR', `¿Confirmas cerrar la ${b.dataset.closePqr}?`, async () => {
        await api(`/api/pqr/${encodeURIComponent(b.dataset.closePqr)}`, {
          method: 'PATCH',
          body: JSON.stringify({ estado: 'Cerrada', dias_resolucion: 1 }),
        });
        toast('PQR cerrada', 'success');
        await load();
      }));
    });
  }

  container.querySelector('#newPqrBtn').addEventListener('click', () => {
    const body = openModal('Registrar PQR', `
      <form id="newPqrForm" class="form-grid">
        <label>Tipo *<select id="pTipo" required><option value="Garantía">Garantía</option><option value="Reclamo">Reclamo</option><option value="Petición">Petición</option><option value="Queja">Queja</option></select></label>
        <label>Canal *<select id="pCanal" required><option value="WhatsApp">WhatsApp</option><option value="Teléfono">Teléfono</option><option value="Correo">Correo</option></select></label>
        <label>ID Cliente (opcional)<input type="text" id="pCli" placeholder="C001" /></label>
        <label>SKU (opcional)<input type="text" id="pSku" placeholder="FR-101" /></label>
        <label class="full-span">Descripción *<textarea id="pDesc" rows="3" required></textarea></label>
        <div class="full-span"><button type="submit" class="btn btn-primary">Guardar PQR</button></div>
      </form>
    `);
    body.querySelector('#newPqrForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/pqr', {
          method: 'POST',
          body: JSON.stringify({
            tipo: body.querySelector('#pTipo').value,
            canal: body.querySelector('#pCanal').value,
            cliente_id: body.querySelector('#pCli').value || null,
            sku: body.querySelector('#pSku').value || null,
            descripcion: body.querySelector('#pDesc').value,
          }),
        });
        toast('PQR registrada', 'success');
        closeModal();
        await load();
      } catch (err) { toast(err.message, 'error'); }
    });
  });

  await load();
}

// 10. PUBLICACIONES
export async function renderPublicaciones(container) {
  container.innerHTML = `<div class="card"><div class="card-head"><h2 class="card-title">Publicaciones Comerciales</h2></div><div id="pubBox">${loadingHtml()}</div></div>`;
  const { publicaciones } = await api('/api/publicaciones');
  const box = container.querySelector('#pubBox');
  if (publicaciones.length === 0) { box.innerHTML = emptyHtml('Sin publicaciones.'); return; }
  let page = 1;
  const draw = () => {
    const meta = paginate(publicaciones, page, 10);
    box.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>Fecha</th><th>Red / Formato</th><th>Tema</th><th>Campaña</th><th>Pauta</th><th>Alcance / Clics</th></tr></thead>
        <tbody>
          ${meta.slice.map((p) => `
            <tr>
              <td><code>${esc(p.post_id)}</code></td>
              <td>${fmtDate(p.fecha)}</td>
              <td>${esc(p.red)} &middot; ${esc(p.formato)}</td>
              <td><strong>${esc(p.tema)}</strong><br/><span class="muted">${esc((p.texto || '').slice(0, 60))}</span></td>
              <td>${esc(p.nombre_campana || p.campana_id || '-')}</td>
              <td>${esc(p.pagada)}</td>
              <td>${p.alcance} / ${p.clics_enlace}</td>
            </tr>
          `).join('')}
        </tbody>
      </table></div>
    `;
    renderPagination(box, meta, (p) => { page = p; draw(); });
  };
  draw();
}

// 11. SEGUIMIENTO
export async function renderSeguimiento(container) {
  container.innerHTML = `<div class="card"><div class="card-head"><h2 class="card-title">Seguimiento Automático (Máximo 2 Mensajes · Control Ley 1581)</h2></div><div id="segBox">${loadingHtml()}</div></div>`;
  async function load() {
    const { seguimiento } = await api('/api/seguimiento');
    const box = container.querySelector('#segBox');
    if (seguimiento.length === 0) { box.innerHTML = emptyHtml('No hay registros de seguimiento aún.'); return; }
    box.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>Cotización</th><th>Cliente</th><th>Estado Cot.</th><th>Autoriza</th><th>Enviados</th><th>Baja</th><th>Último Mensaje</th><th>Acción</th></tr></thead>
        <tbody>
          ${seguimiento.map((s) => `
            <tr>
              <td><code>${esc(s.id_cotizacion)}</code></td>
              <td>${esc(s.cliente_nombre)}<br/><span class="muted">${esc(s.cliente_correo)}</span></td>
              <td>${esc(s.estado_cotizacion)}</td>
              <td>${s.autoriza_seguimiento ? '<span class="pill pill-success">Sí</span>' : '<span class="pill pill-neutral">No</span>'}</td>
              <td>${s.mensajes_enviados} / 2</td>
              <td>${s.baja ? '<span class="pill pill-danger">Sí</span>' : 'No'}</td>
              <td>${esc(s.tipo_ultimo_mensaje || '-')}</td>
              <td>${!s.baja ? `<button class="btn btn-secondary btn-sm" data-baja="${esc(s.id_cotizacion)}">Dar de baja</button>` : '-'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table></div>
    `;
    box.querySelectorAll('[data-baja]').forEach((b) => {
      b.addEventListener('click', () => confirmAction('Dar de baja seguimiento', `¿Desactivar seguimiento para ${b.dataset.baja}?`, async () => {
        await api(`/api/seguimiento/${encodeURIComponent(b.dataset.baja)}/baja`, { method: 'POST' });
        toast('Baja registrada', 'success');
        await load();
      }));
    });
  }
  await load();
}

// 12. CONFIGURACIÓN (POLÍTICAS Y AUDITORÍA - GERENCIA)
export async function renderConfiguracion(container) {
  container.innerHTML = `<div class="grid-2"><div class="card" id="polCard">${loadingHtml()}</div><div class="card" id="audCard">${loadingHtml()}</div></div>`;
  async function load() {
    const [pol, aud] = await Promise.all([
      api('/api/politicas'),
      api('/api/politicas/auditoria/logs?limit=25'),
    ]);

    const polCard = container.querySelector('#polCard');
    polCard.innerHTML = `
      <div class="card-head"><h2 class="card-title">Políticas Globales Configurables</h2></div>
      <div class="form-stack">
        ${pol.politicas.map((p) => `
          <div class="toolbar" style="margin-bottom:0.25rem;">
            <div style="flex:1"><strong>${esc(p.clave)}</strong><br/><span class="muted">${esc(p.descripcion)}</span></div>
            <input type="text" value="${esc(p.valor)}" data-pol="${esc(p.clave)}" style="width:120px" ${p.clave === 'regla_existencias' ? 'disabled' : ''} />
            ${p.clave !== 'regla_existencias' ? `<button class="btn btn-primary btn-sm" data-save-pol="${esc(p.clave)}">Guardar</button>` : ''}
          </div>
        `).join('')}
      </div>
      <h3 style="margin:1.25rem 0 0.75rem;font-size:0.95rem;">Descuentos por Tipo de Cliente</h3>
      <div class="form-stack">
        ${pol.descuentos_tipo_cliente.map((d) => `
          <div class="toolbar" style="margin-bottom:0.25rem;">
            <strong style="flex:1">${esc(d.tipo_cliente)}</strong>
            <input type="number" step="0.5" value="${esc(d.porcentaje_descuento)}" data-disc="${esc(d.tipo_cliente)}" style="width:100px" />
            <button class="btn btn-secondary btn-sm" data-save-disc="${esc(d.tipo_cliente)}">Guardar %</button>
          </div>
        `).join('')}
      </div>
    `;

    polCard.querySelectorAll('[data-save-pol]').forEach((b) => {
      b.addEventListener('click', async () => {
        const k = b.dataset.savePol;
        const val = polCard.querySelector(`[data-pol="${k}"]`).value;
        try {
          await api(`/api/politicas/${encodeURIComponent(k)}`, { method: 'PUT', body: JSON.stringify({ valor: val }) });
          toast('Política actualizada y auditada', 'success');
          await load();
        } catch (err) { toast(err.message, 'error'); }
      });
    });

    polCard.querySelectorAll('[data-save-disc]').forEach((b) => {
      b.addEventListener('click', async () => {
        const t = b.dataset.saveDisc;
        const val = polCard.querySelector(`[data-disc="${t}"]`).value;
        try {
          await api(`/api/politicas/descuentos/${encodeURIComponent(t)}`, { method: 'PUT', body: JSON.stringify({ porcentaje_descuento: Number(val), activo: true }) });
          toast('Descuento actualizado', 'success');
          await load();
        } catch (err) { toast(err.message, 'error'); }
      });
    });

    const audCard = container.querySelector('#audCard');
    audCard.innerHTML = `
      <div class="card-head"><h2 class="card-title">Registro de Auditoría (Control 6)</h2></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Acción</th><th>Entidad</th><th>Usuario</th><th>Fecha</th></tr></thead>
        <tbody>
          ${aud.auditoria.map((a) => `<tr><td><strong>${esc(a.accion)}</strong></td><td>${esc(a.entidad)} (${esc(a.entidad_id)})</td><td>${esc(a.usuario_correo)}</td><td>${fmtDate(a.creado_en)}</td></tr>`).join('')}
        </tbody>
      </table></div>
    `;
  }
  await load();
}
