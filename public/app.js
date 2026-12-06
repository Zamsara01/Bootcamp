const state = {
  token: localStorage.getItem('cs_token') || '',
  user: null,
  productos: [],
};

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Error HTTP ${res.status}`);
  }
  return data;
}

function showAlert(el, msg, ok = false) {
  el.textContent = msg;
  el.classList.remove('hidden', 'ok');
  if (ok) el.classList.add('ok');
}

function renderRoleVisibility() {
  const rol = state.user?.rol;
  document.querySelectorAll('.role-gerencia').forEach((el) => {
    el.classList.toggle('hidden', rol !== 'gerencia');
  });
  document.querySelectorAll('.role-asesor-gerencia').forEach((el) => {
    el.classList.toggle('hidden', rol !== 'asesor' && rol !== 'gerencia');
  });
}

async function initSession() {
  if (!state.token) return;
  try {
    const { usuario } = await api('/api/auth/me');
    state.user = usuario;
    document.getElementById('loginSection').classList.add('hidden');
    document.getElementById('appSection').classList.remove('hidden');
    document.getElementById('userBar').classList.remove('hidden');
    document.getElementById('userInfo').textContent = `${usuario.nombre} (${usuario.rol})`;
    renderRoleVisibility();
    await loadCatalog();
    await loadQuotes();
  } catch {
    state.token = '';
    localStorage.removeItem('cs_token');
  }
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('loginError');
  errEl.classList.add('hidden');
  try {
    const correo = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    const data = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ correo, password }),
    });
    state.token = data.token;
    localStorage.setItem('cs_token', data.token);
    await initSession();
  } catch (err) {
    showAlert(errEl, err.message);
  }
});

document.querySelectorAll('[data-quick-email]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById('loginEmail').value = btn.dataset.quickEmail;
    document.getElementById('loginPassword').value = 'Carsystem2026!';
  });
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  state.token = '';
  state.user = null;
  localStorage.removeItem('cs_token');
  location.reload();
});

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', async () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
    if (tab.dataset.tab === 'indicadores') await loadKpis();
    if (tab.dataset.tab === 'politicas') await loadPoliciesAndAudit();
  });
});

async function loadCatalog() {
  const params = new URLSearchParams();
  const q = document.getElementById('filterQ').value;
  const marca = document.getElementById('filterMarca').value;
  const categoria = document.getElementById('filterCategoria').value;
  const compatibilidad = document.getElementById('filterCompatibilidad').value;
  if (q) params.set('q', q);
  if (marca) params.set('marca', marca);
  if (categoria) params.set('categoria', categoria);
  if (compatibilidad) params.set('compatibilidad', compatibilidad);

  const { productos } = await api(`/api/productos?${params.toString()}`);
  state.productos = productos;

  const tbody = document.getElementById('catalogBody');
  tbody.innerHTML = '';
  const selectSku = document.getElementById('qSku');
  selectSku.innerHTML = '<option value="">Seleccione SKU...</option>';

  for (const p of productos) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><code>${p.sku}</code></td>
      <td>${p.producto}</td>
      <td>${p.marca}</td>
      <td>$${Number(p.precio_cop).toLocaleString('es-CO')}</td>
      <td>${p.stock_fisico}</td>
      <td><button class="btn btn-sm" data-sku="${p.sku}">Ver ficha</button></td>
    `;
    tbody.appendChild(tr);

    const opt = document.createElement('option');
    opt.value = p.sku;
    opt.textContent = `${p.sku} — ${p.producto} ($${Number(p.precio_cop).toLocaleString('es-CO')})`;
    selectSku.appendChild(opt);
  }

  tbody.querySelectorAll('[data-sku]').forEach((btn) => {
    btn.addEventListener('click', () => loadProductDetail(btn.dataset.sku));
  });
}

async function loadProductDetail(sku) {
  const { producto } = await api(`/api/productos/${sku}`);
  const box = document.getElementById('fichaLocal');
  const isGerencia = state.user?.rol === 'gerencia';

  box.innerHTML = `
    <h3>${producto.sku} — ${producto.producto}</h3>
    <p><strong>Categoría:</strong> ${producto.categoria} | <strong>Marca:</strong> ${producto.marca}</p>
    <p><strong>Ref. Fabricante:</strong> ${producto.referencia_fabricante || 'N/A'}</p>
    <p><strong>Compatibilidad:</strong> ${producto.compatibilidad || 'N/A'}</p>
    <p><strong>Especificación:</strong> ${producto.especificacion || 'N/A'}</p>
    <p><strong>Garantía:</strong> ${producto.garantia_meses} meses | <strong>Proveedor:</strong> ${producto.proveedor}</p>
    <p><strong>Precio venta:</strong> $${Number(producto.precio_cop).toLocaleString('es-CO')} COP</p>
    <p><strong>Stock físico disponible:</strong> ${producto.stock_fisico}</p>
    ${isGerencia ? `
      <hr />
      <p><strong>Costo promedio (Gerencia):</strong> $${Number(producto.costo_promedio_cop).toLocaleString('es-CO')} COP</p>
      <p><strong>Margen bruto actual:</strong> ${(Number(producto.margen_bruto) * 100).toFixed(1)}%</p>
      <div class="filters">
        <input type="number" id="newPriceInput" value="${producto.precio_cop}" />
        <button id="savePriceBtn" class="btn btn-primary">Actualizar Precio</button>
      </div>
      <div id="priceMsg" class="alert hidden"></div>
    ` : ''}
  `;

  if (isGerencia) {
    document.getElementById('savePriceBtn').addEventListener('click', async () => {
      const msgEl = document.getElementById('priceMsg');
      try {
        const precio_cop = Number(document.getElementById('newPriceInput').value);
        await api(`/api/productos/${sku}/precio`, {
          method: 'PATCH',
          body: JSON.stringify({ precio_cop }),
        });
        showAlert(msgEl, 'Precio actualizado y auditado.', true);
        await loadCatalog();
        await loadProductDetail(sku);
      } catch (err) {
        showAlert(msgEl, err.message);
      }
    });
  }
}

document.getElementById('filterForm').addEventListener('submit', (e) => {
  e.preventDefault();
  loadCatalog();
});

document.getElementById('quoteForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const resEl = document.getElementById('quoteResult');
  try {
    const payload = {
      sku: document.getElementById('qSku').value,
      cantidad: Number(document.getElementById('qCantidad').value),
      cliente_nombre: document.getElementById('qClienteNombre').value,
      cliente_correo: document.getElementById('qClienteCorreo').value,
      tipo_cliente: document.getElementById('qTipoCliente').value,
      canal: document.getElementById('qCanal').value,
      autorizacion_ley_1581: document.getElementById('qLey1581').checked,
      autoriza_seguimiento: document.getElementById('qSeguimiento').checked,
    };
    const { cotizacion } = await api('/api/cotizaciones', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const msg = cotizacion.tiene_existencias
      ? `Rama A (Automática): ${cotizacion.id_cotizacion} respondida con precio $${Number(cotizacion.precio_cotizado).toLocaleString('es-CO')} COP (vigencia: ${cotizacion.vigencia_hasta}).`
      : `Rama B (Sin existencias): ${cotizacion.id_cotizacion} enviada a la bandeja del asesor.`;
    showAlert(resEl, msg, true);
    await loadQuotes();
  } catch (err) {
    showAlert(resEl, err.message);
  }
});

async function loadQuotes() {
  const { cotizaciones } = await api('/api/cotizaciones');
  const tbody = document.getElementById('quotesBody');
  tbody.innerHTML = '';
  const canManage = state.user?.rol === 'asesor' || state.user?.rol === 'gerencia';

  for (const q of cotizaciones) {
    const tr = document.createElement('tr');
    const isClosed = q.estado === 'Ganada' || q.estado === 'Perdida';
    tr.innerHTML = `
      <td><code>${q.id_cotizacion}</code></td>
      <td>${q.cliente_nombre}<br/><span class="muted">${q.tipo_cliente} · ${q.canal}</span></td>
      <td>${q.sku}</td>
      <td>${q.cantidad}</td>
      <td>${q.estado}</td>
      <td>${q.precio_cotizado ? '$' + Number(q.precio_cotizado).toLocaleString('es-CO') : 'Pendiente'}</td>
      <td>${q.vigencia_hasta ? String(q.vigencia_hasta).slice(0, 10) : '-'}</td>
      <td>${q.urgencia || '-'} ${q.borrador_ia ? '<br/><small>' + q.borrador_ia.slice(0, 60) + '...</small>' : ''}</td>
      <td>
        ${canManage && !isClosed ? `
          <button class="btn btn-sm" data-respond="${q.id_cotizacion}">Confirmar Precio</button>
          <button class="btn btn-sm" data-win="${q.id_cotizacion}">Ganada</button>
          <button class="btn btn-sm" data-lose="${q.id_cotizacion}">Perdida</button>
        ` : (q.motivo_cierre || '-')}
      </td>
    `;
    tbody.appendChild(tr);
  }

  tbody.querySelectorAll('[data-respond]').forEach((b) => {
    b.addEventListener('click', async () => {
      const precio = prompt('Confirmar precio unitario (COP):');
      if (!precio) return;
      try {
        await api(`/api/cotizaciones/${b.dataset.respond}/responder`, {
          method: 'PATCH',
          body: JSON.stringify({ precio_cotizado: Number(precio) }),
        });
        await loadQuotes();
      } catch (err) { alert(err.message); }
    });
  });

  tbody.querySelectorAll('[data-win]').forEach((b) => {
    b.addEventListener('click', async () => {
      const motivo = prompt('Motivo de cierre (obligatorio):', 'Cliente aceptó precio y vigencia');
      if (!motivo) return;
      try {
        await api(`/api/cotizaciones/${b.dataset.win}/cerrar`, {
          method: 'POST',
          body: JSON.stringify({ estado: 'Ganada', motivo_cierre: motivo }),
        });
        await loadQuotes();
        await loadCatalog();
      } catch (err) { alert(err.message); }
    });
  });

  tbody.querySelectorAll('[data-lose]').forEach((b) => {
    b.addEventListener('click', async () => {
      const motivo = prompt('Motivo de pérdida (obligatorio):', 'Precio fuera de presupuesto');
      if (!motivo) return;
      try {
        await api(`/api/cotizaciones/${b.dataset.lose}/cerrar`, {
          method: 'POST',
          body: JSON.stringify({ estado: 'Perdida', motivo_cierre: motivo }),
        });
        await loadQuotes();
      } catch (err) { alert(err.message); }
    });
  });
}

document.getElementById('refreshQuotesBtn').addEventListener('click', loadQuotes);

async function loadKpis() {
  const data = await api('/api/indicadores');
  const h = data.linea_base_historico;
  const o = data.operacion_actual;
  const container = document.getElementById('kpiContainer');
  container.innerHTML = `
    <div class="kpi-card">
      <div>Mediana Respuesta (Histórico)</div>
      <div class="kpi-val">${h.mediana_horas_respuesta || 0} h</div>
      <div class="muted">${h.total} cotizaciones base</div>
    </div>
    <div class="kpi-card">
      <div>Mediana Respuesta (Actual)</div>
      <div class="kpi-val">${o.mediana_horas_respuesta ?? 0} h</div>
      <div class="muted">${o.total} cotizaciones nuevas</div>
    </div>
    <div class="kpi-card">
      <div>Tasa de Cierre (Base vs Actual)</div>
      <div class="kpi-val">${h.tasa_cierre_pct || 0}% / ${o.tasa_cierre_pct || 0}%</div>
      <div class="muted">Ganadas: ${o.ganadas} | Perdidas: ${o.perdidas}</div>
    </div>
    <div class="kpi-card">
      <div>Respuestas Automáticas</div>
      <div class="kpi-val">${o.pct_respuestas_automaticas || 0}%</div>
      <div class="muted">${o.respuestas_automaticas} automáticas · ${o.pct_con_canal || 0}% con canal</div>
    </div>
  `;
}

document.getElementById('refreshKpiBtn').addEventListener('click', loadKpis);

async function loadPoliciesAndAudit() {
  const [polData, audData] = await Promise.all([
    api('/api/politicas'),
    api('/api/politicas/auditoria/logs?limit=25'),
  ]);

  const pDiv = document.getElementById('policiesList');
  pDiv.innerHTML = '';
  for (const p of polData.politicas) {
    const row = document.createElement('div');
    row.className = 'filters';
    row.innerHTML = `
      <strong style="min-width:140px">${p.clave}</strong>
      <input type="text" value="${p.valor}" data-pol-val="${p.clave}" />
      ${p.clave !== 'regla_existencias' ? `<button class="btn btn-sm" data-save-pol="${p.clave}">Guardar</button>` : ''}
    `;
    pDiv.appendChild(row);
  }

  pDiv.querySelectorAll('[data-save-pol]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const clave = btn.dataset.savePol;
      const valor = pDiv.querySelector(`[data-pol-val="${clave}"]`).value;
      try {
        await api(`/api/politicas/${clave}`, {
          method: 'PUT',
          body: JSON.stringify({ valor }),
        });
        await loadPoliciesAndAudit();
      } catch (err) { alert(err.message); }
    });
  });

  const dDiv = document.getElementById('discountsList');
  dDiv.innerHTML = '';
  for (const d of polData.descuentos_tipo_cliente) {
    const row = document.createElement('div');
    row.className = 'filters';
    row.innerHTML = `
      <strong style="min-width:140px">${d.tipo_cliente}</strong>
      <input type="number" step="0.5" value="${d.porcentaje_descuento}" data-disc-val="${d.tipo_cliente}" />
      <button class="btn btn-sm" data-save-disc="${d.tipo_cliente}">Guardar %</button>
    `;
    dDiv.appendChild(row);
  }

  dDiv.querySelectorAll('[data-save-disc]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const tipo = btn.dataset.saveDisc;
      const pct = dDiv.querySelector(`[data-disc-val="${tipo}"]`).value;
      try {
        await api(`/api/politicas/descuentos/${encodeURIComponent(tipo)}`, {
          method: 'PUT',
          body: JSON.stringify({ porcentaje_descuento: Number(pct), activo: true }),
        });
        await loadPoliciesAndAudit();
      } catch (err) { alert(err.message); }
    });
  });

  const aDiv = document.getElementById('auditList');
  aDiv.innerHTML = audData.auditoria
    .map(
      (a) => `
      <div class="audit-item">
        <strong>${a.accion}</strong> · ${a.entidad} (${a.entidad_id})<br/>
        <span class="muted">${a.usuario_correo} (${a.rol}) · ${new Date(a.creado_en).toLocaleString()}</span>
      </div>`
    )
    .join('');
}

document.getElementById('refreshAuditBtn').addEventListener('click', loadPoliciesAndAudit);

initSession();
