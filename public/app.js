import { api, setToken, getToken, setUnauthorizedHandler } from './js/api.js';
import { icons } from './js/icons.js';
import { esc, openModal, closeModal, toast } from './js/ui.js';
import {
  renderDashboard,
  renderProductos,
  renderNuevoProducto,
  renderInventario,
  renderClientes,
  renderCotizaciones,
  renderVentas,
  renderCampanas,
  renderInteracciones,
  renderPqr,
  renderPublicaciones,
  renderSeguimiento,
  renderBaseConocimiento,
  renderConfiguracion,
  renderIdentificacionIA,
} from './js/modules.js';

const NAV_ITEMS = [
  { id: 'dashboard', path: '/dashboard', label: 'Dashboard', subtitle: 'Resumen operativo e indicadores', roles: ['asesor', 'gerencia'], render: renderDashboard },
  { id: 'productos', path: '/catalogo', label: 'Catálogo', subtitle: 'Catálogo de repuestos, compatibilidad y ficha técnica', roles: ['cliente', 'asesor', 'gerencia'], render: renderProductos },
  { id: 'nuevo_producto', path: '/nuevo-producto', label: 'Añadir Producto', subtitle: 'Registro de nuevas referencias en el catálogo', roles: ['asesor', 'gerencia'], render: renderNuevoProducto },
  { id: 'identificacion_ia', path: '/identificacion-ia', label: 'Identificación IA', subtitle: 'Reconocimiento visual de autopartes y benchmark', roles: ['cliente', 'asesor', 'gerencia'], render: renderIdentificacionIA },
  { id: 'inventario', path: '/inventario', label: 'Inventario', subtitle: 'Stock físico, registrado y alertas', roles: ['asesor', 'gerencia'], render: renderInventario },
  { id: 'clientes', path: '/clientes', label: 'Clientes', subtitle: 'Segmentación, registro y fichas', roles: ['asesor', 'gerencia'], render: renderClientes },
  { id: 'cotizaciones', path: '/cotizaciones', label: 'Cotizaciones', subtitle: 'Solicitudes, Rama A/B y bandeja', roles: ['cliente', 'asesor', 'gerencia'], render: renderCotizaciones },
  { id: 'ventas', path: '/ventas', label: 'Ventas', subtitle: 'Historial de operaciones cerradas', roles: ['asesor', 'gerencia'], render: renderVentas },
  { id: 'campanas', path: '/campanas', label: 'Campañas', subtitle: 'Segmentación y retorno (ROAS)', roles: ['asesor', 'gerencia'], render: renderCampanas },
  { id: 'interacciones', path: '/interacciones', label: 'Interacciones', subtitle: 'Historial multicanal con clientes', roles: ['asesor', 'gerencia'], render: renderInteracciones },
  { id: 'pqr', path: '/pqr', label: 'PQR', subtitle: 'Peticiones, quejas, reclamos y garantías', roles: ['cliente', 'asesor', 'gerencia'], render: renderPqr },
  { id: 'publicaciones', path: '/publicaciones', label: 'Publicaciones', subtitle: 'Gestión comercial asociada a campañas', roles: ['asesor', 'gerencia'], render: renderPublicaciones },
  { id: 'seguimiento', path: '/seguimiento', label: 'Seguimiento', subtitle: 'Recordatorios, ofertas y opt-out', roles: ['asesor', 'gerencia'], render: renderSeguimiento },
  { id: 'base_conocimiento', path: '/base-conocimiento', label: 'Base Conocimiento', subtitle: 'Preguntas frecuentes para Gemini y asesores', roles: ['asesor', 'gerencia'], render: renderBaseConocimiento },
  { id: 'configuracion', path: '/configuracion', label: 'Configuración', subtitle: 'Políticas globales y auditoría', roles: ['gerencia'], render: renderConfiguracion },
];

function resolveModuleFromPath(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  if (clean.startsWith('/catalogo/')) {
    return { modId: 'productos', sku: decodeURIComponent(clean.slice('/catalogo/'.length)) };
  }
  const match = NAV_ITEMS.find((i) => i.path === clean);
  return { modId: match ? match.id : null, sku: null };
}

const state = {
  user: null,
  activeModule: null,
  search: '',
};

function mountStaticIcons() {
  document.getElementById('authLogoLogin').innerHTML = icons.logo;
  document.getElementById('authLogoRegister').innerHTML = icons.logo;
  document.getElementById('sidebarLogo').innerHTML = icons.logo;
  document.getElementById('searchIcon').innerHTML = icons.search;
  document.getElementById('notifIcon').innerHTML = icons.bell;
  document.getElementById('openSidebarBtn').innerHTML = icons.menu;
  document.getElementById('closeSidebarBtn').innerHTML = icons.close;
  document.getElementById('modalCloseBtn').innerHTML = icons.close;
  document.getElementById('logoutIcon').innerHTML = icons.logout;
  document.getElementById('sidebarProfileIcon').innerHTML = icons.user;
  document.getElementById('sidebarLogoutIcon').innerHTML = icons.logout;
}

function showAuthView(mode = 'login', push = true) {
  document.getElementById('appShell').classList.add('hidden');
  document.getElementById('authView').classList.remove('hidden');
  const isRegister = mode === 'register';
  document.getElementById('loginPanel').classList.toggle('hidden', isRegister);
  document.getElementById('registerPanel').classList.toggle('hidden', !isRegister);
  document.getElementById('loginError').classList.add('hidden');
  document.getElementById('registerError').classList.add('hidden');
  document.getElementById('registerSuccess').classList.add('hidden');
  document.title = isRegister ? 'Crear Cuenta — CarSystem' : 'Iniciar Sesión — CarSystem';
  const targetPath = isRegister ? '/register' : '/login';
  if (push && window.location.pathname !== targetPath) {
    window.history.pushState({ auth: mode }, '', targetPath);
  } else if (!push && window.location.pathname !== targetPath) {
    window.history.replaceState({ auth: mode }, '', targetPath);
  }
}

function toggleSidebar(open) {
  document.getElementById('sidebar').classList.toggle('open', open);
  document.getElementById('sidebarOverlay').classList.toggle('hidden', !open);
}

function buildSidebar() {
  const nav = document.getElementById('sidebarNav');
  const allowed = NAV_ITEMS.filter((item) => item.roles.includes(state.user.rol));
  const homeMod = state.user.rol === 'cliente' ? 'productos' : 'dashboard';

  nav.innerHTML = `
    <div class="sidebar-section-label">Principal</div>
    <button class="nav-item" id="sidebarHomeBtn">
      <span class="nav-icon">${icons.home}</span>
      <span>Inicio</span>
    </button>
    <div class="sidebar-section-label">Módulos</div>
    ${allowed
      .map(
        (item) => `
      <button class="nav-item ${state.activeModule === item.id ? 'active' : ''}" data-mod="${item.id}">
        <span class="nav-icon">${icons[item.id]}</span>
        <span>${item.label}</span>
      </button>`
      )
      .join('')}
  `;

  nav.querySelector('#sidebarHomeBtn').addEventListener('click', () => {
    toggleSidebar(false);
    navigate(homeMod);
  });

  nav.querySelectorAll('[data-mod]').forEach((btn) => {
    btn.addEventListener('click', () => {
      toggleSidebar(false);
      navigate(btn.dataset.mod);
    });
  });
}

async function loadNotifications() {
  if (!['asesor', 'gerencia'].includes(state.user.rol)) {
    document.getElementById('notifBadge').classList.add('hidden');
    document.getElementById('notifList').innerHTML = '<p class="muted">Sin alertas para tu rol.</p>';
    return;
  }
  try {
    const data = await api('/api/indicadores');
    const items = [];
    for (const a of data.alertas_inventario || []) {
      items.push(`<div class="notif-item"><strong>Stock bajo (${esc(a.sku)})</strong><br/><span class="muted">${esc(a.producto)}: ${a.stock_fisico} / min ${a.stock_minimo}</span></div>`);
    }
    const enBandeja = data.operacion_actual?.en_bandeja || 0;
    if (enBandeja > 0) {
      items.push(`<div class="notif-item"><strong>Cotizaciones en bandeja</strong><br/><span class="muted">${enBandeja} pendientes de atención</span></div>`);
    }
    const pqrAbiertas = data.conteos_generales?.pqr_abiertas || 0;
    if (pqrAbiertas > 0) {
      items.push(`<div class="notif-item"><strong>PQR abiertas</strong><br/><span class="muted">${pqrAbiertas} casos por resolver</span></div>`);
    }
    const badge = document.getElementById('notifBadge');
    badge.textContent = String(items.length);
    badge.classList.toggle('hidden', items.length === 0);
    document.getElementById('notifList').innerHTML = items.length > 0 ? items.join('') : '<p class="muted">Todo al día.</p>';
  } catch {
    document.getElementById('notifList').innerHTML = '<p class="muted">No se pudieron cargar alertas.</p>';
  }
}

async function navigate(modId, { push = true, customPath = null } = {}) {
  const allowed = NAV_ITEMS.filter((i) => i.roles.includes(state.user.rol));
  const target = allowed.find((i) => i.id === modId) || allowed[0];
  state.activeModule = target.id;
  document.getElementById('pageTitle').textContent = target.label;
  document.getElementById('pageSubtitle').textContent = target.subtitle;
  document.title = `${target.label} — CarSystem`;

  const desiredPath = customPath || target.path;
  if (push && window.location.pathname !== desiredPath) {
    window.history.pushState({ modId: target.id }, '', desiredPath);
  } else if (!push && window.location.pathname !== desiredPath) {
    window.history.replaceState({ modId: target.id }, '', desiredPath);
  }

  buildSidebar();

  const main = document.getElementById('mainContent');
  try {
    await target.render(main, { user: state.user, search: state.search, navigate });
  } catch (err) {
    main.innerHTML = `<div class="inline-alert">${esc(err.message)}</div>`;
  }
}

async function startAuthenticatedSession() {
  if (!getToken()) {
    const mode = window.location.pathname.replace(/\/+$/, '') === '/register' ? 'register' : 'login';
    showAuthView(mode, false);
    return;
  }
  try {
    const { usuario } = await api('/api/auth/me');
    state.user = usuario;
    document.getElementById('authView').classList.add('hidden');
    document.getElementById('appShell').classList.remove('hidden');
    document.getElementById('headerUserName').textContent = usuario.nombre;
    document.getElementById('headerUserRole').textContent = usuario.rol;
    document.getElementById('userAvatar').textContent = usuario.nombre.slice(0, 2).toUpperCase();

    const defaultMod = usuario.rol === 'cliente' ? 'productos' : 'dashboard';
    const { modId, sku } = resolveModuleFromPath(window.location.pathname);
    await navigate(modId || defaultMod, {
      push: false,
      customPath: sku ? `/catalogo/${encodeURIComponent(sku)}` : null,
    });
    if (sku) {
      const fichaBtn = document.querySelector(`[data-ficha="${CSS.escape(sku)}"]`);
      if (fichaBtn) fichaBtn.click();
    }
    await loadNotifications();
  } catch {
    setToken('');
    state.user = null;
    showAuthView('login', false);
  }
}

function logout() {
  setToken('');
  state.user = null;
  showAuthView('login', true);
}

window.addEventListener('popstate', () => {
  if (!state.user) {
    const mode = window.location.pathname.replace(/\/+$/, '') === '/register' ? 'register' : 'login';
    showAuthView(mode, false);
    return;
  }
  const { modId } = resolveModuleFromPath(window.location.pathname);
  const defaultMod = state.user.rol === 'cliente' ? 'productos' : 'dashboard';
  navigate(modId || defaultMod, { push: false });
});

mountStaticIcons();
setUnauthorizedHandler(() => {
  toast('Sesión expirada. Inicia sesión nuevamente.', 'error');
  logout();
});

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('loginError');
  errEl.classList.add('hidden');
  try {
    const data = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        correo: document.getElementById('loginEmail').value,
        password: document.getElementById('loginPassword').value,
      }),
    });
    setToken(data.token);
    await startAuthenticatedSession();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  }
});

document.getElementById('goToRegisterLink').addEventListener('click', (e) => {
  e.preventDefault();
  showAuthView('register', true);
});

document.getElementById('goToLoginLink').addEventListener('click', (e) => {
  e.preventDefault();
  showAuthView('login', true);
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('registerError');
  const okEl = document.getElementById('registerSuccess');
  errEl.classList.add('hidden');
  okEl.classList.add('hidden');

  const nombre = document.getElementById('regNombre').value.trim();
  const correo = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const confirmPassword = document.getElementById('regConfirmPassword').value;

  if (nombre.length < 2) {
    errEl.textContent = 'Ingresa tu nombre completo (mínimo 2 caracteres).';
    errEl.classList.remove('hidden');
    return;
  }
  if (password.length < 8) {
    errEl.textContent = 'La contraseña debe tener al menos 8 caracteres.';
    errEl.classList.remove('hidden');
    return;
  }
  if (password !== confirmPassword) {
    errEl.textContent = 'Las contraseñas no coinciden.';
    errEl.classList.remove('hidden');
    return;
  }

  try {
    const data = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ nombre, correo, password, confirmPassword }),
    });
    okEl.textContent = 'Cuenta creada exitosamente. Ingresando al catálogo...';
    okEl.classList.remove('hidden');
    setToken(data.token);
    setTimeout(() => startAuthenticatedSession(), 450);
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  }
});

document.querySelectorAll('[data-quick-email]').forEach((b) => {
  b.addEventListener('click', () => {
    document.getElementById('loginEmail').value = b.dataset.quickEmail;
    document.getElementById('loginPassword').value = 'Carsystem2026!';
  });
});

document.getElementById('logoutBtn').addEventListener('click', logout);
document.getElementById('sidebarLogoutBtn').addEventListener('click', () => {
  toggleSidebar(false);
  logout();
});
document.getElementById('sidebarProfileBtn').addEventListener('click', () => {
  toggleSidebar(false);
  document.getElementById('profileBtn').click();
});
document.getElementById('openSidebarBtn').addEventListener('click', () => toggleSidebar(true));
document.getElementById('closeSidebarBtn').addEventListener('click', () => toggleSidebar(false));
document.getElementById('sidebarOverlay').addEventListener('click', () => toggleSidebar(false));
document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
document.getElementById('modalBackdrop').addEventListener('click', (e) => {
  if (e.target.id === 'modalBackdrop') closeModal();
});

document.getElementById('notifBtn').addEventListener('click', () => {
  document.getElementById('notifPopover').classList.toggle('hidden');
});

document.getElementById('profileBtn').addEventListener('click', async () => {
  const body = openModal('Perfil de Usuario y PQR', `
    <div class="form-stack">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.6rem;padding-bottom:0.75rem;border-bottom:1px solid #e2e8f0;">
        <div><strong>Nombre:</strong><br/>${esc(state.user.nombre)}</div>
        <div><strong>Correo:</strong><br/>${esc(state.user.correo)}</div>
        <div><strong>Rol activo:</strong><br/><span class="pill pill-info">${esc(state.user.rol)}</span></div>
      </div>

      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.5rem;">
          <strong>Sistema de PQR (Peticiones, Quejas, Reclamos y Garantías)</strong>
          <button type="button" class="btn btn-secondary btn-sm" id="profGoPqrBtn">Ver módulo PQR</button>
        </div>
        <div id="profPqrList" class="muted">Cargando PQR...</div>
      </div>

      <form id="profPqrForm" class="form-grid" style="padding-top:0.75rem;border-top:1px solid #e2e8f0;">
        <label>Tipo de solicitud *
          <select id="profPqrTipo" required>
            <option value="Garantía">Garantía</option>
            <option value="Petición">Petición</option>
            <option value="Queja">Queja</option>
            <option value="Reclamo">Reclamo</option>
          </select>
        </label>
        <label>SKU / Cotización (opcional)
          <input type="text" id="profPqrRef" placeholder="Ej. FR-101 o COT-0097" />
        </label>
        <label class="full-span">Descripción *
          <textarea id="profPqrDesc" rows="2" required placeholder="Describe tu petición, queja, reclamo o garantía..."></textarea>
        </label>
        <div class="full-span" style="display:flex;justify-content:flex-end;">
          <button type="submit" class="btn btn-primary btn-sm">Enviar PQR</button>
        </div>
      </form>
    </div>
  `);

  body.querySelector('#profGoPqrBtn').addEventListener('click', () => {
    closeModal();
    navigate('pqr');
  });

  async function loadProfilePqrs() {
    const box = body.querySelector('#profPqrList');
    try {
      const { pqr } = await api('/api/pqr');
      if (!pqr.length) {
        box.innerHTML = '<p class="muted" style="margin:0;">No tienes PQR registradas aún.</p>';
        return;
      }
      box.innerHTML = `
        <div class="table-wrap" style="max-height:180px;overflow:auto;">
          <table>
            <thead><tr><th>ID</th><th>Tipo</th><th>Descripción</th><th>Estado</th></tr></thead>
            <tbody>
              ${pqr.slice(0, 5).map((p) => `
                <tr>
                  <td><code>${esc(p.pqr_id)}</code></td>
                  <td>${esc(p.tipo)}</td>
                  <td>${esc((p.descripcion || '').slice(0, 60))}</td>
                  <td><span class="pill ${p.estado === 'Cerrada' ? 'pill-success' : 'pill-warning'}">${esc(p.estado)}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      box.innerHTML = `<p class="muted">${esc(err.message)}</p>`;
    }
  }

  body.querySelector('#profPqrForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ref = body.querySelector('#profPqrRef').value.trim();
    const isCot = /^COT-/i.test(ref);
    try {
      await api('/api/pqr', {
        method: 'POST',
        body: JSON.stringify({
          tipo: body.querySelector('#profPqrTipo').value,
          canal: 'Web',
          sku: ref && !isCot ? ref : null,
          cotizacion_id: ref && isCot ? ref.toUpperCase() : null,
          descripcion: body.querySelector('#profPqrDesc').value,
        }),
      });
      toast('PQR registrada correctamente', 'success');
      body.querySelector('#profPqrForm').reset();
      await loadProfilePqrs();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  await loadProfilePqrs();
});

let searchTimer;
document.getElementById('globalSearchInput').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.search = e.target.value.trim();
    if (state.user && state.activeModule) navigate(state.activeModule);
  }, 250);
});

startAuthenticatedSession();
