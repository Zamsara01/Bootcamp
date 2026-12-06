import { api } from './api.js';
import { esc, cop, fmtDate, toast, openModal, closeModal, confirmAction, paginate, renderPagination } from './ui.js';

function loadingHtml() {
  return '<div class="loading-state">Cargando datos desde PostgreSQL...</div>';
}

function emptyHtml(msg = 'No hay registros para mostrar.') {
  return `<div class="empty-state">${esc(msg)}</div>`;
}

export async function renderContactanos(container) {
  container.innerHTML = `
    <section class="contact-panel" aria-labelledby="contactTitle">
      <div class="contact-panel-head">
        <span class="pill pill-info">Atención comercial</span>
        <h2 id="contactTitle">Contáctanos</h2>
        <p>Habla con un asesor de CarSystem para resolver dudas, consultar disponibilidad o solicitar apoyo comercial.</p>
      </div>
      <div class="contact-channel-grid">
        <a class="contact-channel" href="https://wa.me/573004128900" target="_blank" rel="noopener"><strong>WhatsApp</strong><span>+57 300 412 8900</span><small>Respuesta comercial rápida</small></a>
        <a class="contact-channel" href="tel:+576044443600"><strong>Línea telefónica</strong><span>(604) 444 3600</span><small>Lun–Vie 7:30 a.m. – 6:00 p.m.</small></a>
        <a class="contact-channel" href="mailto:asesor@carsystem.test"><strong>Correo del asesor</strong><span>asesor@carsystem.test</span><small>Para consultas no urgentes</small></a>
      </div>
    </section>`;
}

// 1. DASHBOARD (Estilo Power BI)
export async function renderDashboard(container, ctx) {
  let activePeriod = '30d';
  async function loadDashboard() {
    container.innerHTML = loadingHtml();
    const data = await api(`/api/indicadores?periodo=${encodeURIComponent(activePeriod)}`);
    const ejecutivo = data.ejecutivo?.kpis || {};
    const h = data.linea_base_historico || {};
    const o = data.operacion_actual || {};
    const inv = data.inventario_resumen || {};
    const cg = data.conteos_generales || {};
    const alerts = data.alertas_inventario || [];
    const activity = data.actividad_reciente || [];
    const campanas = data.campanas_roas || [];
    const convSeg = data.conversion_por_segmento || [];
    const rec = data.recuperacion_y_embudo || {};

    const respActual = o.mediana_horas_respuesta !== null && o.mediana_horas_respuesta !== undefined
      ? Number(o.mediana_horas_respuesta)
      : null;
    const respHist = Number(h.mediana_horas_respuesta || 4);
    const cierreActual = Number(o.tasa_cierre_pct || 0);
    const cierreHist = Number(h.tasa_cierre_pct || 45.8);
    const maxRoas = Math.max(1.5, ...campanas.map((c) => Number(c.roas || 0)));

    const funnelMax = Math.max(1, Number(rec.solicitadas || 0));
    const funnelStages = [
      { label: 'Solicitadas', val: Number(rec.solicitadas || 0), color: '#1D5CE5' },
      { label: 'Respondidas', val: Number(rec.respondidas || 0), color: '#0ea5e9' },
      { label: 'Ganadas', val: Number(rec.ganadas || 0), color: '#10b981' },
      { label: 'Perdidas', val: Number(rec.perdidas || 0), color: '#ef4444' },
    ];

    const segColors = ['#1D5CE5', '#10b981', '#f59e0b', '#6366f1'];
    const segTotal = Math.max(1, convSeg.reduce((acc, s) => acc + Number(s.total || 0), 0));
    let segOffset = 0;
    const donutCircles = convSeg.map((s, idx) => {
      const pct = (Number(s.total || 0) / segTotal) * 100;
      const color = segColors[idx % segColors.length];
      const circle = `<circle r="15.915" cx="21" cy="21" fill="transparent" stroke="${color}" stroke-width="6" stroke-dasharray="${pct.toFixed(2)} ${(100 - pct).toFixed(2)}" stroke-dashoffset="${(-segOffset).toFixed(2)}"></circle>`;
      segOffset += pct;
      return { ...s, pct: Math.round(pct), color, circle };
    });

    const cierreStroke = Math.min(100, Math.max(0, cierreActual));

    container.innerHTML = `
      <div class="pbi-canvas">
        <div class="pbi-topbar">
          <div class="pbi-title-wrap">
            <h2>Tablero Analítico de Operación &mdash; CarSystem 360</h2>
            <p>Línea base del expediente frente a metas operativas en tiempo real &middot; Rol: <strong>${esc(ctx.user.rol)}</strong></p>
          </div>
          <div class="pbi-actions">
            <span class="pill pill-success">PostgreSQL En Vivo</span>
            <label class="sr-only" for="dashboardPeriod">Período</label>
            <select id="dashboardPeriod" class="pbi-period-filter">
              <option value="hoy" ${activePeriod === 'hoy' ? 'selected' : ''}>Hoy</option>
              <option value="7d" ${activePeriod === '7d' ? 'selected' : ''}>Últimos 7 días</option>
              <option value="30d" ${activePeriod === '30d' ? 'selected' : ''}>Últimos 30 días</option>
              <option value="mes" ${activePeriod === 'mes' ? 'selected' : ''}>Este mes</option>
              <option value="anio" ${activePeriod === 'anio' ? 'selected' : ''}>Este año</option>
            </select>
            <button type="button" id="refreshDashBtn" class="btn btn-primary btn-sm">Actualizar Datos</button>
          </div>
        </div>

        <div class="pbi-kpi-strip">
          <div class="pbi-kpi ${respActual !== null && respActual <= respHist ? 'accent-green' : 'accent-amber'}">
            <div class="pbi-kpi-head">
              <span>Mediana Respuesta</span>
              <span class="pill ${respActual !== null && respActual < respHist ? 'pill-success' : 'pill-info'}">Meta &lt; ${respHist}h</span>
            </div>
            <div class="pbi-kpi-num">${respActual !== null ? `${respActual} h` : 'Sin datos'}</div>
            <div class="pbi-kpi-foot"><span>Base histórica: ${respHist} h</span><span>${o.total || 0} cotiz.</span></div>
          </div>

          <div class="pbi-kpi ${cierreActual >= cierreHist ? 'accent-green' : 'accent-amber'}">
            <div class="pbi-kpi-head">
              <span>Tasa de Cierre</span>
              <span class="pill ${cierreActual >= cierreHist ? 'pill-success' : 'pill-warning'}">Meta &ge; ${cierreHist}%</span>
            </div>
            <div class="pbi-kpi-num">${cierreActual}%</div>
            <div class="pbi-kpi-foot"><span>Ganadas: ${o.ganadas || 0}</span><span>Perdidas: ${o.perdidas || 0}</span></div>
          </div>

          <div class="pbi-kpi accent-indigo">
            <div class="pbi-kpi-head">
              <span>Automatización &amp; Canal</span>
              <span class="pill pill-info">Meta 100%</span>
            </div>
            <div class="pbi-kpi-num">${o.pct_respuestas_automaticas || 0}% <small style="font-size:0.78rem;font-weight:600;color:#64748b;">auto</small></div>
            <div class="pbi-kpi-foot"><span>Con canal: ${o.pct_con_canal || 0}%</span><span>Rama A: ${o.respuestas_automaticas || 0}</span></div>
          </div>

          <div class="pbi-kpi">
            <div class="pbi-kpi-head">
              <span>Bandeja &amp; Recuperación</span>
              <span class="pill ${Number(o.en_bandeja || 0) > 0 ? 'pill-warning' : 'pill-success'}">${o.en_bandeja || 0} pendientes</span>
            </div>
            <div class="pbi-kpi-num">${rec.recuperadas_seguimiento || 0} <small style="font-size:0.78rem;font-weight:600;color:#64748b;">recup.</small></div>
            <div class="pbi-kpi-foot"><span>Respondidas: ${o.respondidas || 0}</span><span>Seguimiento: ${rec.total_con_seguimiento || 0}</span></div>
          </div>

          <div class="pbi-kpi accent-green">
            <div class="pbi-kpi-head">
              <span>Ventas &amp; Stock</span>
              <span class="pill ${Number(inv.productos_stock_bajo || 0) > 0 ? 'pill-danger' : 'pill-success'}">${inv.productos_stock_bajo || 0} alertas</span>
            </div>
            <div class="pbi-kpi-num">${cop(ejecutivo.ventas_totales_cop)}</div>
            <div class="pbi-kpi-foot"><span>${ejecutivo.numero_ventas || 0} ventas del período</span><span>${inv.total_stock_fisico || 0} unid. (${inv.total_productos || 0} SKUs)</span></div>
          </div>
        </div>

        <div class="grid-2">
          <div class="pbi-card">
            <div class="pbi-card-head">
              <div>
                <h3>Embudo de Conversión Comercial</h3>
                <span class="pbi-card-sub">Flujo operativo desde solicitud hasta cierre</span>
              </div>
              <span class="pill pill-info">${rec.solicitadas || 0} solicitudes</span>
            </div>
            <div class="pbi-funnel">
              ${funnelStages.map((st) => `
                <div class="pbi-funnel-row">
                  <strong>${st.label}</strong>
                  <div class="pbi-funnel-track">
                    <div class="pbi-funnel-bar" style="width:${Math.max(st.val > 0 ? 6 : 0, Math.round((st.val / funnelMax) * 100))}%;background:${st.color};"></div>
                  </div>
                  <span style="text-align:right;font-weight:700;font-variant-numeric:tabular-nums;">${st.val}</span>
                </div>
              `).join('')}
            </div>
            <div style="margin-top:0.9rem;padding-top:0.75rem;border-top:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;font-size:0.82rem;">
              <span class="muted">Línea base histórica (${h.total || 0} cotizaciones): <strong>${h.ganadas || 0} ganadas / ${h.perdidas || 0} perdidas</strong></span>
              <span class="pill pill-success">PQR abiertas: ${cg.pqr_abiertas || 0}</span>
            </div>
          </div>

          <div class="pbi-card">
            <div class="pbi-card-head">
              <div>
                <h3>Línea Base vs Meta (Cierre y Respuesta)</h3>
                <span class="pbi-card-sub">Comparativa directa frente a objetivos del caso</span>
              </div>
            </div>
            <div class="pbi-donut-wrap">
              <svg width="116" height="116" viewBox="0 0 42 42" aria-label="Indicador de tasa de cierre">
                <circle r="15.915" cx="21" cy="21" fill="transparent" stroke="#e2e8f0" stroke-width="5"></circle>
                <circle r="15.915" cx="21" cy="21" fill="transparent" stroke="${cierreActual >= cierreHist ? '#10b981' : '#1D5CE5'}" stroke-width="5" stroke-dasharray="${cierreStroke} ${100 - cierreStroke}" stroke-dashoffset="25"></circle>
                <text x="21" y="21.5" text-anchor="middle" dominant-baseline="middle" font-size="7.5" font-weight="800" fill="#0f172a">${cierreActual}%</text>
              </svg>
              <div style="flex:1;min-width:190px;display:flex;flex-direction:column;gap:0.65rem;">
                <div class="bar-row" style="margin:0;">
                  <div class="bar-meta"><span>Respuesta Histórica</span><strong>${respHist} h</strong></div>
                  <div class="bar-track"><div class="bar-fill" style="width:100%;background:#94a3b8;"></div></div>
                </div>
                <div class="bar-row" style="margin:0;">
                  <div class="bar-meta"><span>Respuesta Actual</span><strong>${respActual !== null ? `${respActual} h` : '0 h'}</strong></div>
                  <div class="bar-track"><div class="bar-fill success" style="width:${respActual !== null ? Math.min(100, Math.max(4, (respActual / Math.max(0.1, respHist)) * 100)) : 0}%"></div></div>
                </div>
                <div class="bar-row" style="margin:0;">
                  <div class="bar-meta"><span>Cobertura de Canal</span><strong>${o.pct_con_canal || 0}%</strong></div>
                  <div class="bar-track"><div class="bar-fill info" style="width:${Math.min(100, Number(o.pct_con_canal || 0))}%"></div></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="grid-2">
          <div class="pbi-card">
            <div class="pbi-card-head">
              <div>
                <h3>ROAS por Campaña</h3>
                <span class="pbi-card-sub">Retorno sobre inversión publicitaria (equilibrio 1.0x)</span>
              </div>
            </div>
            ${campanas.length === 0 ? emptyHtml('Sin campañas registradas.') : campanas.map((c) => {
              const r = Number(c.roas || 0);
              const pct = Math.min(100, Math.round((r / maxRoas) * 100));
              return `
                <div class="bar-row">
                  <div class="bar-meta">
                    <span><code>${esc(c.campana_id)}</code> &middot; ${esc(c.nombre)}</span>
                    <span><strong>${c.roas}x</strong> <span class="pill ${r >= 1 ? 'pill-success' : 'pill-danger'}">${r >= 1 ? 'Rentable' : 'Pausar'}</span></span>
                  </div>
                  <div class="bar-track"><div class="bar-fill ${r >= 1 ? 'info' : 'danger'}" style="width:${pct}%"></div></div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="pbi-card">
            <div class="pbi-card-head">
              <div>
                <h3>Conversión por Segmento</h3>
                <span class="pbi-card-sub">Distribución de cotizaciones y efectividad</span>
              </div>
            </div>
            ${convSeg.length === 0 ? emptyHtml('Sin cotizaciones segmentadas aún.') : `
              <div class="pbi-donut-wrap">
                <svg width="112" height="112" viewBox="0 0 42 42" aria-label="Distribución por segmento">
                  <circle r="15.915" cx="21" cy="21" fill="transparent" stroke="#f1f5f9" stroke-width="6"></circle>
                  ${donutCircles.map((d) => d.circle).join('')}
                  <text x="21" y="21.5" text-anchor="middle" dominant-baseline="middle" font-size="7" font-weight="700" fill="#0f172a">${segTotal}</text>
                </svg>
                <div class="pbi-legend">
                  ${donutCircles.map((d) => `
                    <div class="pbi-legend-item">
                      <span><span class="pbi-dot" style="background:${d.color};"></span>${esc(d.segmento)}</span>
                      <span><strong>${d.total}</strong> (${d.tasa_cierre_pct ?? 0}% cierre)</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            `}
          </div>
        </div>

        <div class="grid-2">
          <div class="pbi-card">
            <div class="pbi-card-head">
              <div>
                <h3>Alertas de Inventario</h3>
                <span class="pbi-card-sub">Referencias con stock físico &le; mínimo</span>
              </div>
            </div>
            ${alerts.length === 0 ? emptyHtml('Sin alertas de stock bajo.') : `
              <div class="table-wrap"><table><thead><tr><th>SKU</th><th>Producto</th><th>Físico</th><th>Mínimo</th></tr></thead><tbody>
                ${alerts.map((a) => `<tr><td><code>${esc(a.sku)}</code></td><td>${esc(a.producto)}</td><td><span class="pill pill-danger">${a.stock_fisico}</span></td><td>${a.stock_minimo}</td></tr>`).join('')}
              </tbody></table></div>
            `}
          </div>

          <div class="pbi-card">
            <div class="pbi-card-head">
              <div>
                <h3>Actividad Reciente (Auditoría)</h3>
                <span class="pbi-card-sub">Últimos eventos trazables del sistema</span>
              </div>
            </div>
            ${activity.length === 0 ? emptyHtml('Sin actividad registrada aún.') : `
              <div class="table-wrap"><table><thead><tr><th>Acción</th><th>Entidad</th><th>Usuario</th><th>Fecha</th></tr></thead><tbody>
                ${activity.map((a) => `<tr><td><strong>${esc(a.accion)}</strong></td><td>${esc(a.entidad)} (${esc(a.entidad_id)})</td><td>${esc(a.usuario_correo)}</td><td>${fmtDate(a.creado_en)}</td></tr>`).join('')}
              </tbody></table></div>
            `}
          </div>
        </div>

        ${ctx.user.rol === 'gerencia' && data.cartera_por_segmento ? `
          <div class="pbi-card">
            <div class="pbi-card-head">
              <div>
                <h3>Cartera por Segmento (Solo Gerencia)</h3>
                <span class="pbi-card-sub">Valor acumulado y proyección de recompra</span>
              </div>
            </div>
            <div class="table-wrap"><table><thead><tr><th>Segmento</th><th>Clientes</th><th>Total Ventas</th><th>Última Compra</th><th>Próxima Recompra Est.</th></tr></thead><tbody>
              ${data.cartera_por_segmento.map((s) => `<tr><td><strong>${esc(s.segmento)}</strong></td><td>${s.clientes}</td><td>${cop(s.total_ventas_cop)}</td><td>${fmtDate(s.ultima_compra)}</td><td>${fmtDate(s.proxima_recompra)}</td></tr>`).join('')}
            </tbody></table></div>
          </div>
        ` : ''}
      </div>
    `;

    container.querySelector('#refreshDashBtn').addEventListener('click', loadDashboard);
    container.querySelector('#dashboardPeriod').addEventListener('change', (event) => {
      activePeriod = event.target.value;
      loadDashboard();
    });
  }

  await loadDashboard();
}

const PLACEHOLDER_IMG = '/assets/images/producto-placeholder.svg';

function toAccentInsensitivePattern(term) {
  const map = {
    a: '[aáàäâ]',
    e: '[eéèëê]',
    i: '[iíìïî]',
    o: '[oóòöô]',
    u: '[uúùüû]',
    n: '[nñ]',
  };
  return term
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/[aeioun]/gi, (ch) => map[ch.toLowerCase()] || ch);
}

function highlightMatches(text, terms = []) {
  const safe = esc(text || '');
  if (!safe || !Array.isArray(terms) || terms.length === 0) return safe;
  const escapedTerms = terms
    .map((t) => String(t || '').trim())
    .filter((t) => t.length >= 2)
    .sort((a, b) => b.length - a.length)
    .map(toAccentInsensitivePattern);
  if (escapedTerms.length === 0) return safe;
  const re = new RegExp(`(${escapedTerms.join('|')})`, 'gi');
  return safe.replace(re, '<mark style="background:#fef3c7;color:#191B23;padding:0 2px;border-radius:2px;">$1</mark>');
}

function matchBadgeHtml(tipo) {
  if (!tipo) return '';
  if (tipo === 'exacta') return '<span class="pill pill-success">Exacta</span>';
  if (tipo === 'parcial') return '<span class="pill pill-info">Parcial</span>';
  return '<span class="pill pill-warning">Relacionado</span>';
}

function bindImagePreview(inputEl, imgEl) {
  if (!inputEl || !imgEl) return;
  inputEl.addEventListener('change', () => {
    const file = inputEl.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { imgEl.src = reader.result; };
    reader.readAsDataURL(file);
  });
}

// 2. CATÁLOGO (PRODUCTOS) — Estética AutoPlanet + Imágenes + Edición Gerencia
export async function renderProductos(container, ctx) {
  const isGerencia = ctx.user.rol === 'gerencia';
  const canCreate = isGerencia || ctx.user.rol === 'asesor';
  container.innerHTML = `
    <div class="relative rounded-md overflow-hidden bg-[#0A0C10] text-white mb-5 border border-[#262A36] min-h-[320px] lg:min-h-[380px] flex flex-col justify-between">
      <img src="/assets/images/catalogo_carsystem_hero.jpeg" alt="Catálogo de repuestos CarSystem"
        class="absolute inset-0 w-full h-full object-cover object-center opacity-65" />
      <div class="absolute inset-0 bg-gradient-to-r from-[#0A0C10]/90 via-[#0A0C10]/55 to-transparent"></div>
      <div class="relative z-10 p-6 lg:p-10 flex-1 flex flex-col justify-between gap-6">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="max-w-xl">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-[#141720] border border-[#262A36] text-xs font-semibold text-[#A1A7B8] mb-2">
              <span class="w-2 h-2 rounded-full bg-[#1D5CE5]"></span>
              Catálogo Oficial &middot; Respuesta Automática con Existencias
            </span>
            <h2 class="font-display text-2xl lg:text-3xl font-extrabold text-white m-0">Catálogo de Repuestos CarSystem</h2>
            <p class="text-sm text-[#A1A7B8] mt-1 mb-0">Filtra por marca, categoría o compatibilidad de vehículo y solicita tu cotización en segundos.</p>
          </div>
          ${canCreate ? `<button type="button" id="newProductBtn" class="btn btn-primary">+ Nuevo Producto</button>` : ''}
        </div>

        <form id="prodFilterForm" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          <input type="text" id="fQ" placeholder="Buscar nombre, SKU, referencia, sinónimo o función..." value="${esc(ctx.search || '')}"
            class="rounded-sm bg-[#141720] border border-[#262A36] text-white placeholder:text-[#A1A7B8] text-sm px-3 py-2" />
          <input type="text" id="fMarca" placeholder="Marca (ej. Frenotec)"
            class="rounded-sm bg-[#141720] border border-[#262A36] text-white placeholder:text-[#A1A7B8] text-sm px-3 py-2" />
          <select id="fCat" class="rounded-sm bg-[#141720] border border-[#262A36] text-white text-sm px-3 py-2">
            <option value="">Todas las categorías</option>
            <option value="Frenos">Frenos</option>
            <option value="Motor">Motor</option>
            <option value="Suspensión">Suspensión</option>
            <option value="Eléctrico">Eléctrico</option>
            <option value="Refrigeración">Refrigeración</option>
            <option value="Filtros">Filtros</option>
          </select>
          <input type="text" id="fComp" placeholder="Vehículo / Año (ej. Mazda 3)"
            class="rounded-sm bg-[#141720] border border-[#262A36] text-white placeholder:text-[#A1A7B8] text-sm px-3 py-2" />
          <button type="submit" class="inline-flex items-center justify-center px-4 py-2 rounded-sm bg-[#1D5CE5] hover:bg-[#0044BC] text-white text-sm font-semibold transition-colors">
            Filtrar Catálogo
          </button>
        </form>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn btn-secondary btn-sm" data-cat-chip="">Todos</button>
        <button type="button" class="btn btn-secondary btn-sm" data-cat-chip="Frenos">Frenos</button>
        <button type="button" class="btn btn-secondary btn-sm" data-cat-chip="Motor">Motor</button>
        <button type="button" class="btn btn-secondary btn-sm" data-cat-chip="Suspensión">Suspensión</button>
        <button type="button" class="btn btn-secondary btn-sm" data-cat-chip="Eléctrico">Eléctrico</button>
        <button type="button" class="btn btn-secondary btn-sm" data-cat-chip="Refrigeración">Refrigeración</button>
        <button type="button" class="btn btn-secondary btn-sm" data-cat-chip="Filtros">Filtros</button>
      </div>
      <span id="catCountLabel" class="muted"></span>
    </div>

    <div id="prodTableBox">${loadingHtml()}</div>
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
    container.querySelector('#catCountLabel').textContent = `${productos.length} referencias encontradas`;

    if (productos.length === 0) {
      box.innerHTML = emptyHtml(
        q
          ? `No encontramos coincidencias suficientemente relevantes para "${q}". Prueba con el SKU, marca, referencia o función de la pieza (ej. "enfría el motor", "balatas").`
          : 'No se encontraron productos con esos filtros.'
      );
      return;
    }

    const meta = paginate(productos, page, 12);
    box.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        ${meta.slice.map((p) => {
          const terms = p.terminos_coincidentes || [];
          return `
          <article class="bg-white border border-[#D9DCE8] rounded p-4 flex flex-col justify-between gap-3 hover:border-[#1D5CE5] transition-colors ${!p.activo ? 'opacity-65' : ''}">
            <div class="flex flex-col gap-2">
              <div class="flex items-center justify-between gap-1 flex-wrap">
                <span class="pill ${p.stock_fisico > 0 ? 'pill-success' : 'pill-danger'}">
                  ${p.stock_fisico > 0 ? `Stock: ${p.stock_fisico}` : 'Sin stock'}
                </span>
                ${matchBadgeHtml(p.tipo_coincidencia)}
                ${!p.activo ? '<span class="pill pill-warning">Inactivo</span>' : ''}
                <code>${highlightMatches(p.sku, terms)}</code>
              </div>
              <div class="h-40 bg-[#F8FAFC] border border-[#E2E8F0] rounded flex items-center justify-center p-2 overflow-hidden">
                <img src="${esc(p.imagen_url || PLACEHOLDER_IMG)}" alt="${esc(p.producto)}"
                  class="max-h-full max-w-full object-contain" />
              </div>
              <div class="text-xs font-semibold text-[#1D5CE5] uppercase tracking-wide">${highlightMatches(p.marca, terms)} &middot; ${highlightMatches(p.categoria, terms)}</div>
              <h3 class="font-semibold text-[15px] text-[#191B23] m-0 leading-snug">${highlightMatches(p.producto, terms)}</h3>
              ${p.referencia_fabricante ? `<div class="text-[11px] font-mono text-[#737686]">Ref: ${highlightMatches(p.referencia_fabricante, terms)}</div>` : ''}
              <p class="text-xs text-[#434655] m-0">${highlightMatches(p.compatibilidad || p.especificacion || '', terms)}</p>
            </div>
            <footer class="flex flex-col gap-2 pt-3 border-t border-[#D9DCE8]">
              <div class="flex items-end justify-between">
                <span class="text-xs text-[#737686]">Garantía ${p.garantia_meses}m</span>
                <span class="font-mono text-[15px] font-bold text-[#1D5CE5] tabular-nums">${cop(p.precio_cop)}</span>
              </div>
              <div class="flex gap-2">
                <button type="button" class="btn btn-secondary btn-sm flex-1" data-ficha="${esc(p.sku)}">Ver ficha</button>
                <button type="button" class="btn btn-primary btn-sm flex-1" data-cotizar="${esc(p.sku)}">Cotizar</button>
              </div>
              ${isGerencia ? `<button type="button" class="btn btn-ghost btn-sm btn-block" data-edit-prod="${esc(p.sku)}">Editar producto</button>` : ''}
            </footer>
          </article>
        `;
        }).join('')}
      </div>
    `;

    renderPagination(box, meta, (p) => { page = p; load(); });
    box.querySelectorAll('[data-ficha]').forEach((b) => {
      b.addEventListener('click', () => openProductModal(b.dataset.ficha, ctx, load));
    });
    box.querySelectorAll('[data-edit-prod]').forEach((b) => {
      b.addEventListener('click', () => openEditProductModal(b.dataset.editProd, load));
    });
    box.querySelectorAll('[data-cotizar]').forEach((b) => {
      b.addEventListener('click', () => openNewQuoteModal(ctx, b.dataset.cotizar, () => {
        if (ctx.navigate) ctx.navigate('cotizaciones');
      }));
    });
  }

  if (canCreate) {
    container.querySelector('#newProductBtn').addEventListener('click', () => openCreateProductModal(load, isGerencia));
  }
  container.querySelector('#prodFilterForm').addEventListener('submit', (e) => {
    e.preventDefault();
    page = 1;
    load();
  });
  container.querySelectorAll('[data-cat-chip]').forEach((chip) => {
    chip.addEventListener('click', () => {
      container.querySelector('#fCat').value = chip.dataset.catChip;
      page = 1;
      load();
    });
  });
  await load();
}

async function openProductModal(sku, ctx, onUpdated) {
  const { producto } = await api(`/api/productos/${encodeURIComponent(sku)}`);
  const isGerencia = ctx.user.rol === 'gerencia';
  const body = openModal(`Ficha Técnica — ${producto.sku}`, `
    <div class="form-grid">
      <div class="full-span h-48 bg-[#F8FAFC] border border-[#E2E8F0] rounded flex items-center justify-center p-3">
        <img src="${esc(producto.imagen_url || PLACEHOLDER_IMG)}" alt="${esc(producto.producto)}" class="max-h-full max-w-full object-contain" />
      </div>
      <div><strong>Producto:</strong><br/>${esc(producto.producto)}</div>
      <div><strong>Categoría / Marca:</strong><br/>${esc(producto.categoria)} &middot; ${esc(producto.marca)}</div>
      <div><strong>Ref. Fabricante:</strong><br/>${esc(producto.referencia_fabricante || 'N/A')}</div>
      <div><strong>Garantía / Proveedor:</strong><br/>${producto.garantia_meses} meses &middot; ${esc(producto.proveedor || 'N/A')}</div>
      <div class="full-span"><strong>Compatibilidad:</strong><br/>${esc(producto.compatibilidad || 'N/A')}</div>
      <div class="full-span"><strong>Especificación:</strong><br/>${esc(producto.especificacion || 'N/A')}</div>
      <div><strong>Precio de venta:</strong><br/>${cop(producto.precio_cop)}</div>
      <div><strong>Stock físico disponible:</strong><br/>${producto.stock_fisico} unidades</div>
      ${isGerencia ? `
        <div><strong>Costo promedio (Gerencia):</strong><br/>${cop(producto.costo_promedio_cop)}</div>
        <div><strong>Margen bruto actual:</strong><br/>${(Number(producto.margen_bruto) * 100).toFixed(1)}%</div>
        <div class="full-span" style="display:flex;justify-content:flex-end;gap:0.5rem;border-top:1px solid var(--border);padding-top:0.85rem;">
          <button type="button" id="modalOpenEditBtn" class="btn btn-primary">Editar producto e imagen</button>
        </div>
      ` : ''}
    </div>
  `);

  if (isGerencia) {
    body.querySelector('#modalOpenEditBtn').addEventListener('click', () => openEditProductModal(sku, onUpdated));
  }
}

async function openCreateProductModal(onUpdated, isGerencia = false) {
  const body = openModal('Nuevo Producto en Catálogo', `
    <form id="createProdForm" class="form-grid">
      <label>SKU *<input type="text" id="cpSku" required placeholder="FR-105" /></label>
      <label>Nombre del producto *<input type="text" id="cpNombre" required /></label>
      <label>Categoría *<select id="cpCat" required><option value="Frenos">Frenos</option><option value="Motor">Motor</option><option value="Suspensión">Suspensión</option><option value="Eléctrico">Eléctrico</option><option value="Refrigeración">Refrigeración</option><option value="Filtros">Filtros</option></select></label>
      <label>Marca *<input type="text" id="cpMarca" required /></label>
      <label>Precio venta (COP) *<input type="number" id="cpPrecio" required min="1" /></label>
      ${isGerencia ? '<label>Costo promedio (COP)<input type="number" id="cpCosto" min="0" value="0" /></label>' : ''}
      <label>Stock físico inicial<input type="number" id="cpStock" min="0" value="0" /></label>
      <label>Garantía (meses)<input type="number" id="cpGarantia" min="0" value="6" /></label>
      <label>Ref. fabricante<input type="text" id="cpRef" /></label>
      <label>Proveedor<input type="text" id="cpProv" /></label>
      <label class="full-span">Compatibilidad<input type="text" id="cpComp" placeholder="Mazda 3 (2014-2019)" /></label>
      <label class="full-span">Especificación técnica<textarea id="cpEsp" rows="2"></textarea></label>
      ${isGerencia ? `
      <div class="full-span">
        <label>Imagen del producto (JPG, PNG o WEBP, máx. 2 MB)
          <input type="file" id="cpImg" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" />
        </label>
        <div class="h-32 mt-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded flex items-center justify-center p-2">
          <img id="cpPreview" src="${PLACEHOLDER_IMG}" alt="Vista previa" class="max-h-full max-w-full object-contain" />
        </div>
      </div>` : ''}
      <div class="full-span"><button type="submit" class="btn btn-primary">Crear Producto</button></div>
    </form>
  `);

  if (isGerencia) {
    bindImagePreview(body.querySelector('#cpImg'), body.querySelector('#cpPreview'));
  }

  body.querySelector('#createProdForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    try {
      const payload = {
        sku: body.querySelector('#cpSku').value,
        producto: body.querySelector('#cpNombre').value,
        categoria: body.querySelector('#cpCat').value,
        marca: body.querySelector('#cpMarca').value,
        precio_cop: Number(body.querySelector('#cpPrecio').value),
        ...(isGerencia ? { costo_promedio_cop: Number(body.querySelector('#cpCosto')?.value || 0) } : {}),
        stock_fisico: Number(body.querySelector('#cpStock').value || 0),
        garantia_meses: Number(body.querySelector('#cpGarantia').value || 0),
        referencia_fabricante: body.querySelector('#cpRef').value,
        proveedor: body.querySelector('#cpProv').value,
        compatibilidad: body.querySelector('#cpComp').value,
        especificacion: body.querySelector('#cpEsp').value,
      };
      const { producto } = await api('/api/productos', { method: 'POST', body: JSON.stringify(payload) });

      const file = isGerencia ? body.querySelector('#cpImg')?.files?.[0] : null;
      if (file) {
        const fd = new FormData();
        fd.append('imagen', file);
        await api(`/api/productos/${encodeURIComponent(producto.sku)}/imagen`, { method: 'POST', body: fd });
      }

      toast(`Producto ${producto.sku} creado correctamente`, 'success');
      closeModal();
      await onUpdated();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

// 2B. MÓDULO DEDICADO: AÑADIR PRODUCTO (ASESOR / GERENCIA)
export async function renderNuevoProducto(container, ctx) {
  const isGerencia = ctx.user.rol === 'gerencia';
  container.innerHTML = `
    <div class="card">
      <div class="card-head">
        <div>
          <h2 class="card-title">Añadir Nuevo Producto al Catálogo</h2>
          <p class="muted" style="margin:0.25rem 0 0;">Registra nuevas referencias automotrices con su inventario inicial y ficha técnica.</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="npGoCatalogBtn">Ver Catálogo</button>
      </div>
      <form id="npForm" class="form-grid">
        <label>SKU *<input type="text" id="npSku" required placeholder="Ej. FR-105" /></label>
        <label>Nombre del producto *<input type="text" id="npNombre" required placeholder="Ej. Pastillas de freno traseras" /></label>
        <label>Categoría *
          <select id="npCat" required>
            <option value="Frenos">Frenos</option>
            <option value="Motor">Motor</option>
            <option value="Suspensión">Suspensión</option>
            <option value="Eléctrico">Eléctrico</option>
            <option value="Refrigeración">Refrigeración</option>
            <option value="Filtros">Filtros</option>
          </select>
        </label>
        <label>Marca *<input type="text" id="npMarca" required placeholder="Ej. Frenotec" /></label>
        <label>Precio venta (COP) *<input type="number" id="npPrecio" required min="1" /></label>
        ${isGerencia ? '<label>Costo promedio (COP)<input type="number" id="npCosto" min="0" value="0" /></label>' : ''}
        <label>Stock físico inicial<input type="number" id="npStock" min="0" value="0" /></label>
        <label>Garantía (meses)<input type="number" id="npGarantia" min="0" value="6" /></label>
        <label>Ref. fabricante<input type="text" id="npRef" placeholder="Ej. FT-D1730" /></label>
        <label>Proveedor<input type="text" id="npProv" /></label>
        <label class="full-span">Compatibilidad<input type="text" id="npComp" placeholder="Ej. Mazda 3 (2014–2019)" /></label>
        <label class="full-span">Especificación técnica<textarea id="npEsp" rows="3" placeholder="Detalles técnicos, medidas o presentación..."></textarea></label>
        <div class="full-span" style="display:flex;justify-content:flex-end;gap:0.6rem;">
          <button type="reset" class="btn btn-secondary">Limpiar</button>
          <button type="submit" class="btn btn-primary">Guardar Producto</button>
        </div>
      </form>
    </div>
  `;

  container.querySelector('#npGoCatalogBtn').addEventListener('click', () => {
    if (ctx.navigate) ctx.navigate('productos');
  });

  container.querySelector('#npForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    try {
      const payload = {
        sku: container.querySelector('#npSku').value,
        producto: container.querySelector('#npNombre').value,
        categoria: container.querySelector('#npCat').value,
        marca: container.querySelector('#npMarca').value,
        precio_cop: Number(container.querySelector('#npPrecio').value),
        ...(isGerencia ? { costo_promedio_cop: Number(container.querySelector('#npCosto')?.value || 0) } : {}),
        stock_fisico: Number(container.querySelector('#npStock').value || 0),
        garantia_meses: Number(container.querySelector('#npGarantia').value || 0),
        referencia_fabricante: container.querySelector('#npRef').value,
        proveedor: container.querySelector('#npProv').value,
        compatibilidad: container.querySelector('#npComp').value,
        especificacion: container.querySelector('#npEsp').value,
      };
      const { producto } = await api('/api/productos', { method: 'POST', body: JSON.stringify(payload) });
      toast(`Producto ${producto.sku} añadido al catálogo`, 'success');
      e.target.reset();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

async function openEditProductModal(sku, onUpdated) {
  const { producto } = await api(`/api/productos/${encodeURIComponent(sku)}`);
  const body = openModal(`Editar Producto — ${producto.sku}`, `
    <form id="editProdForm" class="form-grid">
      <label>Nombre del producto *<input type="text" id="epNombre" value="${esc(producto.producto)}" required /></label>
      <label>Categoría *<input type="text" id="epCat" value="${esc(producto.categoria)}" required /></label>
      <label>Marca *<input type="text" id="epMarca" value="${esc(producto.marca)}" required /></label>
      <label>Precio venta (COP) *<input type="number" id="epPrecio" value="${producto.precio_cop}" required min="1" /></label>
      <label>Ref. fabricante<input type="text" id="epRef" value="${esc(producto.referencia_fabricante || '')}" /></label>
      <label>Proveedor<input type="text" id="epProv" value="${esc(producto.proveedor || '')}" /></label>
      <label>Garantía (meses)<input type="number" id="epGarantia" value="${producto.garantia_meses}" min="0" /></label>
      <label class="checkbox-line" style="align-self:end;padding-bottom:0.4rem;">
        <input type="checkbox" id="epActivo" ${producto.activo ? 'checked' : ''} /> Producto activo en catálogo
      </label>
      <label class="full-span">Compatibilidad<input type="text" id="epComp" value="${esc(producto.compatibilidad || '')}" /></label>
      <label class="full-span">Especificación técnica<textarea id="epEsp" rows="2">${esc(producto.especificacion || '')}</textarea></label>
      <div class="full-span" style="border-top:1px solid var(--border);padding-top:0.75rem;">
        <label>Cambiar fotografía (JPG, PNG, WEBP, máx. 2 MB)
          <input type="file" id="epImg" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" />
        </label>
        <div class="h-32 mt-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded flex items-center justify-center p-2">
          <img id="epPreview" src="${esc(producto.imagen_url || PLACEHOLDER_IMG)}" alt="Vista previa" class="max-h-full max-w-full object-contain" />
        </div>
        ${producto.imagen_url ? `<button type="button" id="epDelImgBtn" class="btn btn-danger btn-sm mt-2">Eliminar imagen actual</button>` : ''}
      </div>
      <div class="full-span"><button type="submit" class="btn btn-primary">Guardar Cambios</button></div>
    </form>
  `);

  bindImagePreview(body.querySelector('#epImg'), body.querySelector('#epPreview'));

  const delBtn = body.querySelector('#epDelImgBtn');
  if (delBtn) {
    delBtn.addEventListener('click', async () => {
      try {
        await api(`/api/productos/${encodeURIComponent(sku)}/imagen`, { method: 'DELETE' });
        body.querySelector('#epPreview').src = PLACEHOLDER_IMG;
        delBtn.remove();
        toast('Imagen eliminada del producto', 'success');
        await onUpdated();
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  body.querySelector('#editProdForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api(`/api/productos/${encodeURIComponent(sku)}`, {
        method: 'PUT',
        body: JSON.stringify({
          producto: body.querySelector('#epNombre').value,
          categoria: body.querySelector('#epCat').value,
          marca: body.querySelector('#epMarca').value,
          precio_cop: Number(body.querySelector('#epPrecio').value),
          referencia_fabricante: body.querySelector('#epRef').value,
          proveedor: body.querySelector('#epProv').value,
          garantia_meses: Number(body.querySelector('#epGarantia').value || 0),
          activo: body.querySelector('#epActivo').checked,
          compatibilidad: body.querySelector('#epComp').value,
          especificacion: body.querySelector('#epEsp').value,
        }),
      });

      const file = body.querySelector('#epImg').files?.[0];
      if (file) {
        const fd = new FormData();
        fd.append('imagen', file);
        await api(`/api/productos/${encodeURIComponent(sku)}/imagen`, { method: 'POST', body: fd });
      }

      toast(`Producto ${sku} actualizado y auditado`, 'success');
      closeModal();
      await onUpdated();
    } catch (err) { toast(err.message, 'error'); }
  });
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

async function openEmailAdvisorModal({ cotizacion_id = '', sku = '' } = {}) {
  let asesores = [{ nombre: 'Asesor Comercial', correo: 'asesor@carsystem.test', rol: 'asesor' }];
  try {
    const resp = await api('/api/interacciones/asesores');
    if (Array.isArray(resp.asesores) && resp.asesores.length > 0) asesores = resp.asesores;
  } catch {
    // Fallback al correo por defecto si falla la consulta
  }

  const defaultSubj = cotizacion_id
    ? `Consulta sobre cotización ${cotizacion_id}${sku ? ` (${sku})` : ''}`
    : sku
      ? `Consulta sobre repuesto ${sku}`
      : 'Consulta comercial CarSystem';

  const body = openModal('Hablar por Correo con un Asesor', `
    <form id="mailAdvisorForm" class="form-stack">
      <label>Asesor destinatario *
        <select id="maTo" required>
          ${asesores.map((a) => `<option value="${esc(a.correo)}">${esc(a.nombre)} (${esc(a.correo)})</option>`).join('')}
        </select>
      </label>
      <label>Asunto *
        <input type="text" id="maSubj" value="${esc(defaultSubj)}" required minlength="3" />
      </label>
      <label>Mensaje *
        <textarea id="maMsg" rows="4" required minlength="3" placeholder="Escribe tu consulta, solicitud de ajuste o duda para el asesor..."></textarea>
      </label>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
        <a id="maMailtoDirect" href="#" class="btn btn-secondary btn-sm">Abrir en mi app de correo</a>
        <button type="submit" class="btn btn-primary">Enviar mensaje al asesor</button>
      </div>
    </form>
  `);

  const syncMailto = () => {
    const to = body.querySelector('#maTo').value;
    const subj = body.querySelector('#maSubj').value;
    const msg = body.querySelector('#maMsg').value;
    body.querySelector('#maMailtoDirect').href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(msg)}`;
  };
  body.querySelectorAll('#maTo, #maSubj, #maMsg').forEach((el) => el.addEventListener('input', syncMailto));
  syncMailto();

  body.querySelector('#mailAdvisorForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      const resp = await api('/api/interacciones/correo-asesor', {
        method: 'POST',
        body: JSON.stringify({
          asesor_correo: body.querySelector('#maTo').value,
          asunto: body.querySelector('#maSubj').value,
          mensaje: body.querySelector('#maMsg').value,
          cotizacion_id: cotizacion_id || null,
          sku: sku || null,
        }),
      });
      toast('Mensaje enviado y registrado para el asesor', 'success');
      closeModal();
      if (resp.mailto_url) {
        const openNative = document.createElement('a');
        openNative.href = resp.mailto_url;
      }
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });
}

// 5. COTIZACIONES
export async function renderCotizaciones(container, ctx) {
  container.innerHTML = `
    <div class="card">
      <div class="card-head">
        <h2 class="card-title">Gestión de Cotizaciones</h2>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          <button class="btn btn-secondary" id="contactAdvisorBtn">Correo al Asesor</button>
          <button class="btn btn-primary" id="newQuoteBtn">Nueva Cotización</button>
        </div>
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
        <thead><tr><th>ID</th><th>Cliente</th><th>SKU / Cant.</th><th>Existencias</th><th>Precio</th><th>Vigencia</th><th>Estado</th><th>IA / Mensajes</th><th>Acciones</th></tr></thead>
        <tbody>
          ${meta.slice.map((q) => {
            const closed = q.estado === 'Ganada' || q.estado === 'Perdida';
            const pill = q.estado === 'Ganada' ? 'pill-success' : q.estado === 'Perdida' ? 'pill-danger' : q.estado === 'Respondida' ? 'pill-info' : 'pill-warning';
            const iaBlock = q.urgencia ? `<strong>${esc(q.urgencia)}</strong><br/><span class="muted">${esc((q.borrador_ia || '').slice(0, 50))}</span>` : '';
            const counterBlock = q.contrarespuesta_cliente
              ? `<div style="margin-top:0.25rem;font-size:0.78rem;color:#1D5CE5;"><strong>Cliente:</strong> ${esc(q.contrarespuesta_cliente)}</div>`
              : '';
            return `
              <tr>
                <td><code>${esc(q.id_cotizacion)}</code></td>
                <td><strong>${esc(q.cliente_nombre)}</strong><br/><span class="muted">${esc(q.tipo_cliente)} &middot; ${esc(q.canal)}</span></td>
                <td><code>${esc(q.sku)}</code> &times; ${q.cantidad}</td>
                <td>${q.tiene_existencias ? '<span class="pill pill-success">Rama A</span>' : '<span class="pill pill-warning">Rama B</span>'}</td>
                <td>${q.precio_cotizado ? cop(q.precio_cotizado) : '<span class="muted">Pendiente</span>'}</td>
                <td>${fmtDate(q.vigencia_hasta)}</td>
                <td><span class="pill ${pill}">${esc(q.estado)}</span></td>
                <td>${iaBlock || counterBlock ? `${iaBlock}${counterBlock}` : '-'}</td>
                <td>
                  ${canManage && !closed ? `
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                      <button class="btn btn-secondary btn-sm" data-resp="${esc(q.id_cotizacion)}">Precio</button>
                      <button class="btn btn-primary btn-sm" data-win="${esc(q.id_cotizacion)}">Ganada</button>
                      <button class="btn btn-danger btn-sm" data-lose="${esc(q.id_cotizacion)}">Perdida</button>
                    </div>
                  ` : !canManage && !closed ? `
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                      ${q.estado === 'Respondida' ? `<button class="btn btn-primary btn-sm" data-contra="${esc(q.id_cotizacion)}">Contra-responder</button>` : ''}
                      <button class="btn btn-secondary btn-sm" data-mail-asesor="${esc(q.id_cotizacion)}" data-sku="${esc(q.sku)}">Correo</button>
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
    box.querySelectorAll('[data-contra]').forEach((b) => {
      b.addEventListener('click', () => {
        const body = openModal(`Contra-responder Cotización — ${b.dataset.contra}`, `
          <form id="contraForm" class="form-stack">
            <label>Tu respuesta o comentario para el asesor *
              <textarea id="crMsg" rows="3" required minlength="3" placeholder="Ej. ¿Es posible un descuento por compra de 2 juegos o entrega hoy?"></textarea>
            </label>
            <label>Precio sugerido (COP, opcional)
              <input type="number" id="crPrecio" min="1" placeholder="Opcional" />
            </label>
            <button type="submit" class="btn btn-primary">Enviar contrarrespuesta</button>
          </form>
        `);
        body.querySelector('#contraForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = e.target.querySelector('button[type="submit"]');
          btn.disabled = true;
          try {
            const pVal = body.querySelector('#crPrecio').value;
            await api(`/api/cotizaciones/${encodeURIComponent(b.dataset.contra)}/contrarespuesta`, {
              method: 'POST',
              body: JSON.stringify({
                mensaje: body.querySelector('#crMsg').value,
                precio_sugerido: pVal ? Number(pVal) : null,
              }),
            });
            toast('Contrarrespuesta enviada al asesor', 'success');
            closeModal();
            await load();
          } catch (err) {
            toast(err.message, 'error');
          } finally {
            btn.disabled = false;
          }
        });
      });
    });
    box.querySelectorAll('[data-mail-asesor]').forEach((b) => {
      b.addEventListener('click', () => openEmailAdvisorModal({ cotizacion_id: b.dataset.mailAsesor, sku: b.dataset.sku }));
    });
  }

  container.querySelector('#contactAdvisorBtn').addEventListener('click', () => openEmailAdvisorModal());
  container.querySelector('#newQuoteBtn').addEventListener('click', () => openNewQuoteModal(ctx, '', load));

  await load();
}

async function openNewQuoteModal(ctx, preselectedSku = '', onDone = async () => {}) {
  const canManage = ctx.user.rol === 'asesor' || ctx.user.rol === 'gerencia';
  const [{ productos }, clientesResp] = await Promise.all([
    api('/api/productos'),
    canManage ? api('/api/clientes') : Promise.resolve({ clientes: [] }),
  ]);
  const body = openModal('Nueva Solicitud de Cotización', `
    <form id="newQuoteForm" class="form-grid">
      <label>Producto (SKU) *
        <select id="nqSku" required>
          <option value="">Seleccione SKU...</option>
          ${productos.map((p) => `<option value="${esc(p.sku)}" ${p.sku === preselectedSku ? 'selected' : ''}>${esc(p.sku)} — ${esc(p.producto)} (Stock: ${p.stock_fisico})</option>`).join('')}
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
      <label>Nombre cliente *<input type="text" id="nqNombre" value="${ctx.user.rol === 'cliente' ? esc(ctx.user.nombre) : ''}" required /></label>
      <label>Correo cliente *<input type="email" id="nqCorreo" value="${ctx.user.rol === 'cliente' ? esc(ctx.user.correo) : ''}" required /></label>
      <label>Tipo cliente *<select id="nqTipo" required><option value="Taller">Taller</option><option value="Particular" ${ctx.user.rol === 'cliente' ? 'selected' : ''}>Particular</option></select></label>
      <label>Canal *<select id="nqCanal" required><option value="">Seleccione...</option><option value="Web" selected>Web</option><option value="WhatsApp">WhatsApp</option><option value="Instagram">Instagram</option><option value="Teléfono">Teléfono</option><option value="Correo">Correo</option></select></label>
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
      await onDone();
    } catch (err) { toast(err.message, 'error'); }
  });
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
  container.innerHTML = `<div class="card"><div class="card-head"><h2 class="card-title">Campañas Comerciales, ROAS y Enlaces UTM</h2></div><div id="cmpBox">${loadingHtml()}</div></div>`;
  const { campanas } = await api('/api/campanas');
  const box = container.querySelector('#cmpBox');
  if (campanas.length === 0) { box.innerHTML = emptyHtml('Sin campañas registradas.'); return; }
  box.innerHTML = `
    <div class="table-wrap"><table>
      <thead><tr><th>ID</th><th>Campaña</th><th>Canal</th><th>Fechas</th><th>Inversión</th><th>Cotiz. / Ventas</th><th>Valor Ventas</th><th>ROAS</th><th>Decisión</th><th>Enlace</th></tr></thead>
      <tbody>
        ${campanas.map((c) => {
          const roasNum = Number(c.roas || 0);
          const decision = roasNum >= 1 ? '<span class="pill pill-success">Mantener</span>' : '<span class="pill pill-danger">Evaluar pausa</span>';
          const utmUrl = `${window.location.origin}/catalogo?utm_campaign=${encodeURIComponent(c.campana_id)}`;
          return `
          <tr>
            <td><code>${esc(c.campana_id)}</code></td>
            <td><strong>${esc(c.nombre)}</strong><br/><span class="muted">${esc(c.objetivo_declarado || '')}</span></td>
            <td>${esc(c.canal)}</td>
            <td>${fmtDate(c.fecha_inicio)} a ${fmtDate(c.fecha_fin)}</td>
            <td>${cop(c.inversion_cop)}</td>
            <td>${c.cotizaciones_con_origen} / ${c.ventas_con_origen}</td>
            <td>${cop(c.valor_ventas_con_origen_cop)}</td>
            <td><span class="pill ${roasNum >= 1 ? 'pill-success' : 'pill-warning'}">${c.roas}x</span></td>
            <td>${decision}</td>
            <td><button type="button" class="btn btn-secondary btn-sm" data-copy-utm="${esc(utmUrl)}">Copiar UTM</button></td>
          </tr>`;
        }).join('')}
      </tbody>
    </table></div>
  `;
  box.querySelectorAll('[data-copy-utm]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copyUtm);
        toast('Enlace UTM copiado al portapapeles', 'success');
      } catch {
        toast(`Enlace UTM: ${btn.dataset.copyUtm}`, 'info');
      }
    });
  });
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
export async function renderPqr(container, ctx) {
  const canManage = ctx?.user?.rol === 'asesor' || ctx?.user?.rol === 'gerencia';
  container.innerHTML = `
    <div class="card">
      <div class="card-head">
        <h2 class="card-title">${canManage ? 'Gestión de PQR (Peticiones, Quejas y Reclamos)' : 'Mis PQR (Peticiones, Quejas y Reclamos)'}</h2>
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
        <thead><tr><th>ID</th><th>Fecha</th><th>Tipo</th><th>Cliente</th><th>Descripción</th><th>Estado</th><th>${canManage ? 'Acción' : 'Resolución'}</th></tr></thead>
        <tbody>
          ${pqr.map((p) => `
            <tr>
              <td><code>${esc(p.pqr_id)}</code></td>
              <td>${fmtDate(p.fecha)}</td>
              <td>${esc(p.tipo)}</td>
              <td>${esc(p.nombre_cliente || p.cliente_id || '-')}</td>
              <td>${esc(p.descripcion)}</td>
              <td><span class="pill ${p.estado === 'Cerrada' ? 'pill-success' : 'pill-warning'}">${esc(p.estado)}</span></td>
              <td>${p.estado !== 'Cerrada' ? (canManage ? `<button class="btn btn-secondary btn-sm" data-close-pqr="${esc(p.pqr_id)}">Cerrar</button>` : '<span class="muted">En revisión</span>') : `${p.dias_resolucion ?? 0} días`}</td>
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
        <label>Canal *<select id="pCanal" required><option value="Web">Web</option><option value="WhatsApp">WhatsApp</option><option value="Teléfono">Teléfono</option><option value="Correo">Correo</option></select></label>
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

// 11B. BASE DE CONOCIMIENTO (GEMINI / ASESOR)
export async function renderBaseConocimiento(container, ctx) {
  const isGerencia = ctx.user.rol === 'gerencia';
  container.innerHTML = `
    <div class="card">
      <div class="card-head">
        <h2 class="card-title">Base de Conocimiento (Respuestas Oficiales para IA y Asesores)</h2>
        ${isGerencia ? '<button type="button" class="btn btn-primary btn-sm" id="newKbBtn">+ Nueva Pregunta</button>' : ''}
      </div>
      <div id="kbBox">${loadingHtml()}</div>
    </div>
  `;

  async function load() {
    const { base_conocimiento } = await api('/api/base-conocimiento');
    const box = container.querySelector('#kbBox');
    if (base_conocimiento.length === 0) {
      box.innerHTML = emptyHtml('Sin entradas en la base de conocimiento.');
      return;
    }
    box.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>Categoría</th><th>Pregunta</th><th>Respuesta Oficial</th></tr></thead>
        <tbody>
          ${base_conocimiento.map((k) => `
            <tr>
              <td><span class="pill pill-info">${esc(k.categoria)}</span></td>
              <td><strong>${esc(k.pregunta)}</strong></td>
              <td>${esc(k.respuesta)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table></div>
    `;
  }

  if (isGerencia) {
    container.querySelector('#newKbBtn').addEventListener('click', () => {
      const body = openModal('Agregar Pregunta a Base de Conocimiento', `
        <form id="kbForm">
          <div class="form-group"><label>Categoría</label><input id="kbCat" required placeholder="Ej. Garantía, Envíos, Pagos" /></div>
          <div class="form-group"><label>Pregunta</label><input id="kbPreg" required /></div>
          <div class="form-group"><label>Respuesta Oficial</label><textarea id="kbResp" rows="3" required></textarea></div>
          <div style="display:flex;justify-content:flex-end;gap:0.6rem;">
            <button type="button" class="btn btn-secondary" id="kbCancel">Cancelar</button>
            <button type="submit" class="btn btn-primary">Guardar</button>
          </div>
        </form>
      `);
      body.querySelector('#kbCancel').addEventListener('click', closeModal);
      body.querySelector('#kbForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await api('/api/base-conocimiento', {
            method: 'POST',
            body: JSON.stringify({
              categoria: body.querySelector('#kbCat').value,
              pregunta: body.querySelector('#kbPreg').value,
              respuesta: body.querySelector('#kbResp').value,
            }),
          });
          closeModal();
          toast('Pregunta agregada a la base de conocimiento', 'success');
          await load();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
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

// 13. IDENTIFICACIÓN DE AUTOPARTES CON IA
export async function renderIdentificacionIA(container, ctx) {
  container.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <div class="card-head"><h2 class="card-title">Identificación de autopartes con IA</h2></div>
        <p class="muted" style="margin-top:0;">
          Sube una fotografía de la pieza automotriz (JPG, JPEG, PNG o WEBP, máx. 2 MB). La IA analiza rasgos visuales y compara contra el benchmark del catálogo CarSystem. <strong>La IA no fija precios, no modifica inventario ni crea productos automáticamente.</strong>
        </p>
        <div class="form-stack">
          <label>Fotografía de la pieza *
            <input type="file" id="aiPartFile" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" />
          </label>
          <div class="h-56 bg-[#F8FAFC] border border-[#D9DCE8] rounded flex items-center justify-center p-3 overflow-hidden">
            <img id="aiPartPreview" src="${PLACEHOLDER_IMG}" alt="Vista previa de la pieza" class="max-h-full max-w-full object-contain" />
          </div>
          <div class="flex gap-2 flex-wrap">
            <button type="button" id="aiAnalyzeBtn" class="btn btn-primary" disabled>Analizar pieza</button>
            <button type="button" id="aiClearBtn" class="btn btn-secondary hidden">Eliminar / reemplazar imagen</button>
          </div>
          <div id="aiStatusBox" class="muted hidden"></div>
        </div>
      </div>

      <div class="card" id="aiResultCard">
        <div class="card-head"><h2 class="card-title">Resultado del Análisis</h2></div>
        <div id="aiResultBox">${emptyHtml('Sube una fotografía y presiona "Analizar pieza" para iniciar.')}</div>
      </div>
    </div>

    <div class="card">
      <div class="card-head"><h2 class="card-title">Coincidencias del Benchmark y Catálogo</h2></div>
      <div id="aiMatchesBox">${emptyHtml('Aquí aparecerán las posibles coincidencias ordenadas por relevancia.')}</div>
    </div>

    <div class="card">
      <div class="card-head"><h2 class="card-title">Historial de Identificaciones</h2></div>
      <div id="aiHistoryBox">${loadingHtml()}</div>
    </div>
  `;

  const fileInput = container.querySelector('#aiPartFile');
  const previewImg = container.querySelector('#aiPartPreview');
  const analyzeBtn = container.querySelector('#aiAnalyzeBtn');
  const clearBtn = container.querySelector('#aiClearBtn');
  const statusBox = container.querySelector('#aiStatusBox');
  const resultBox = container.querySelector('#aiResultBox');
  const matchesBox = container.querySelector('#aiMatchesBox');

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { previewImg.src = reader.result; };
    reader.readAsDataURL(file);
    analyzeBtn.disabled = false;
    clearBtn.classList.remove('hidden');
  });

  clearBtn.addEventListener('click', () => {
    fileInput.value = '';
    previewImg.src = PLACEHOLDER_IMG;
    analyzeBtn.disabled = true;
    clearBtn.classList.add('hidden');
    statusBox.classList.add('hidden');
  });

  async function loadHistory() {
    try {
      const { historial } = await api('/api/ia/autopartes/historial');
      const hBox = container.querySelector('#aiHistoryBox');
      if (historial.length === 0) {
        hBox.innerHTML = emptyHtml('No hay identificaciones registradas aún.');
        return;
      }
      hBox.innerHTML = `
        <div class="table-wrap"><table>
          <thead><tr><th>ID</th><th>Archivo</th><th>Estado IA</th><th>Confirmación</th><th>SKU Confirmado</th><th>Fecha</th></tr></thead>
          <tbody>
            ${historial.map((h) => `
              <tr>
                <td><code>#${h.id}</code></td>
                <td>${esc(h.imagen_nombre_original || '-')}</td>
                <td><span class="pill pill-info">${esc(h.estado_identificacion)}</span></td>
                <td><span class="pill ${h.confirmacion_usuario === 'confirmada' ? 'pill-success' : h.confirmacion_usuario === 'rechazada' ? 'pill-danger' : 'pill-warning'}">${esc(h.confirmacion_usuario)}</span></td>
                <td>${h.sku_confirmado ? `<code>${esc(h.sku_confirmado)}</code>` : '-'}</td>
                <td>${fmtDate(h.creado_en)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table></div>
      `;
    } catch (err) {
      container.querySelector('#aiHistoryBox').innerHTML = `<div class="inline-alert">${esc(err.message)}</div>`;
    }
  }

  function renderIdentificationOutput(ident) {
    const ia = ident.resultado_ia || {};
    const matches = ident.coincidencias || [];

    resultBox.innerHTML = `
      <div class="form-grid">
        <div><strong>Estado:</strong><br/><span class="pill pill-info">${esc(ident.estado_identificacion)}</span></div>
        <div><strong>Pieza detectada:</strong><br/>${esc(ia.nombre_pieza || 'No determinada')}</div>
        <div><strong>Categoría:</strong><br/>${esc(ia.categoria_automotriz || 'N/A')}</div>
        <div><strong>Componente / Material:</strong><br/>${esc(ia.tipo_componente || 'N/A')} &middot; ${esc(ia.material_aparente || 'N/A')}</div>
        <div><strong>Fabricante visible:</strong><br/>${esc(ia.fabricante_visible || 'No visible')}</div>
        <div><strong>Referencia visible:</strong><br/>${esc(ia.referencia_visible || 'No visible')}</div>
        <div class="full-span"><strong>Función en el vehículo:</strong><br/>${esc(ia.funcion_vehiculo || 'N/A')}</div>
        <div class="full-span"><strong>Características físicas:</strong><br/>${esc((ia.caracteristicas_fisicas || []).join(', ') || 'N/A')}</div>
        <div class="full-span"><strong>Vehículos compatibles (con evidencia):</strong><br/>${esc((ia.vehiculos_compatibles || []).join(', ') || 'Sin evidencia suficiente')}</div>
        <div class="full-span">
          <button type="button" id="aiRejectBtn" class="btn btn-danger btn-sm">Rechazar identificación</button>
        </div>
      </div>
    `;

    resultBox.querySelector('#aiRejectBtn').addEventListener('click', async () => {
      try {
        await api(`/api/ia/autopartes/${ident.id}/confirmar`, {
          method: 'POST',
          body: JSON.stringify({ decision: 'rechazada' }),
        });
        toast('Identificación rechazada y registrada en auditoría', 'info');
        await loadHistory();
      } catch (err) { toast(err.message, 'error'); }
    });

    if (matches.length === 0) {
      matchesBox.innerHTML = emptyHtml('No se encontraron coincidencias confiables en el catálogo de CarSystem.');
      return;
    }

    matchesBox.innerHTML = `
      <p class="muted" style="margin-top:0;">Nota: la similitud estimada es un índice de coincidencia de atributos y referencia; <strong>no equivale a certeza estadística</strong>.</p>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${matches.map((m) => `
          <article class="bg-white border border-[#D9DCE8] rounded p-4 flex flex-col justify-between gap-3">
            <div class="flex flex-col gap-2">
              <div class="flex items-center justify-between">
                <span class="pill pill-info">Similitud est.: ${m.similitud_estimada}%</span>
                <code>${esc(m.sku)}</code>
              </div>
              <div class="h-32 bg-[#F8FAFC] border border-[#E2E8F0] rounded flex items-center justify-center p-2">
                <img src="${esc(m.imagen_referencia || PLACEHOLDER_IMG)}" alt="${esc(m.producto)}" class="max-h-full max-w-full object-contain" />
              </div>
              <h3 class="font-semibold text-[15px] m-0">${esc(m.producto)}</h3>
              <p class="text-xs text-[#434655] m-0">${esc(m.marca)} &middot; ${esc(m.categoria)} &middot; Ref: ${esc(m.referencia_fabricante || 'N/A')}</p>
              <p class="text-xs text-[#737686] m-0"><strong>Confianza:</strong> ${esc(m.nivel_confianza)} &middot; ${m.disponible ? `Stock: ${m.stock_fisico}` : 'Sin stock'}</p>
              <p class="text-xs text-[#434655] m-0">${esc((m.coincidencias_caracteristicas || []).join(' · '))}</p>
            </div>
            <div class="flex gap-2 pt-2 border-t border-[#D9DCE8]">
              <button type="button" class="btn btn-secondary btn-sm flex-1" data-ai-view="${esc(m.sku)}">Ver en catálogo</button>
              <button type="button" class="btn btn-primary btn-sm flex-1" data-ai-confirm="${esc(m.sku)}">Confirmar pieza</button>
            </div>
          </article>
        `).join('')}
      </div>
    `;

    matchesBox.querySelectorAll('[data-ai-view]').forEach((b) => {
      b.addEventListener('click', () => openProductModal(b.dataset.aiView, ctx, async () => {}));
    });
    matchesBox.querySelectorAll('[data-ai-confirm]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          await api(`/api/ia/autopartes/${ident.id}/confirmar`, {
            method: 'POST',
            body: JSON.stringify({ decision: 'confirmada', sku_confirmado: b.dataset.aiConfirm }),
          });
          toast(`Pieza ${b.dataset.aiConfirm} confirmada`, 'success');
          await loadHistory();
        } catch (err) { toast(err.message, 'error'); }
      });
    });
  }

  analyzeBtn.addEventListener('click', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    analyzeBtn.disabled = true;
    statusBox.textContent = 'Analizando fotografía con Gemini Vision y comparando contra el benchmark...';
    statusBox.classList.remove('hidden');
    resultBox.innerHTML = loadingHtml();

    try {
      const fd = new FormData();
      fd.append('imagen', file);
      const { identificacion } = await api('/api/ia/autopartes/analizar', { method: 'POST', body: fd });
      renderIdentificationOutput(identificacion);
      toast('Análisis completado', 'success');
      await loadHistory();
    } catch (err) {
      resultBox.innerHTML = `<div class="inline-alert">${esc(err.message)}</div>`;
      toast(err.message, 'error');
    } finally {
      analyzeBtn.disabled = false;
      statusBox.classList.add('hidden');
    }
  });

  await loadHistory();
}
