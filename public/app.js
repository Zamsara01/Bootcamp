import { api, setToken, getToken, setUnauthorizedHandler } from './js/api.js';
import { icons } from './js/icons.js';
import { esc, openModal, closeModal, toast } from './js/ui.js';
import {
  renderDashboard,
  renderProductos,
  renderInventario,
  renderClientes,
  renderCotizaciones,
  renderVentas,
  renderCampanas,
  renderInteracciones,
  renderPqr,
  renderPublicaciones,
  renderSeguimiento,
  renderConfiguracion,
} from './js/modules.js';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', subtitle: 'Resumen operativo e indicadores', roles: ['asesor', 'gerencia'], render: renderDashboard },
  { id: 'productos', label: 'Productos', subtitle: 'Catálogo, compatibilidad y ficha técnica', roles: ['cliente', 'asesor', 'gerencia'], render: renderProductos },
  { id: 'inventario', label: 'Inventario', subtitle: 'Stock físico, registrado y alertas', roles: ['asesor', 'gerencia'], render: renderInventario },
  { id: 'clientes', label: 'Clientes', subtitle: 'Segmentación, registro y fichas', roles: ['asesor', 'gerencia'], render: renderClientes },
  { id: 'cotizaciones', label: 'Cotizaciones', subtitle: 'Solicitudes, Rama A/B y bandeja', roles: ['cliente', 'asesor', 'gerencia'], render: renderCotizaciones },
  { id: 'ventas', label: 'Ventas', subtitle: 'Historial de operaciones cerradas', roles: ['asesor', 'gerencia'], render: renderVentas },
  { id: 'campanas', label: 'Campañas', subtitle: 'Segmentación y retorno (ROAS)', roles: ['asesor', 'gerencia'], render: renderCampanas },
  { id: 'interacciones', label: 'Interacciones', subtitle: 'Historial multicanal con clientes', roles: ['asesor', 'gerencia'], render: renderInteracciones },
  { id: 'pqr', label: 'PQR', subtitle: 'Peticiones, quejas, reclamos y garantías', roles: ['asesor', 'gerencia'], render: renderPqr },
  { id: 'publicaciones', label: 'Publicaciones', subtitle: 'Gestión comercial asociada a campañas', roles: ['asesor', 'gerencia'], render: renderPublicaciones },
  { id: 'seguimiento', label: 'Seguimiento', subtitle: 'Recordatorios, ofertas y opt-out', roles: ['asesor', 'gerencia'], render: renderSeguimiento },
  { id: 'configuracion', label: 'Configuración', subtitle: 'Políticas globales y auditoría', roles: ['gerencia'], render: renderConfiguracion },
];

const state = {
  user: null,
  activeModule: null,
  search: '',
};

function mountStaticIcons() {
  document.getElementById('authLogo').innerHTML = icons.logo;
  document.getElementById('sidebarLogo').innerHTML = icons.logo;
  document.getElementById('searchIcon').innerHTML = icons.search;
  document.getElementById('notifIcon').innerHTML = icons.bell;
  document.getElementById('openSidebarBtn').innerHTML = icons.menu;
  document.getElementById('closeSidebarBtn').innerHTML = icons.close;
  document.getElementById('modalCloseBtn').innerHTML = icons.close;
  document.getElementById('logoutIcon').innerHTML = icons.logout;
}

function toggleSidebar(open) {
  const sb = document.getElementById('sidebar');
  const ov = document.getElementById('sidebarOverlay');
  sb.classList.toggle('open', open);
  ov.classList.toggle('hidden', !open);
}

function buildSidebar() {
  const nav = document.getElementById('sidebarNav');
  const allowed = NAV_ITEMS.filter((item) => item.roles.includes(state.user.rol));
  nav.innerHTML = allowed
    .map(
      (item) => `
      <button class="nav-item ${state.activeModule === item.id ? 'active' : ''}" data-mod="${item.id}">
        <span class="nav-icon">${icons[item.id]}</span>
        <span>${item.label}</span>
      </button>`
    )
    .join('');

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

async function navigate(modId) {
  const allowed = NAV_ITEMS.filter((i) => i.roles.includes(state.user.rol));
  const target = allowed.find((i) => i.id === modId) || allowed[0];
  state.activeModule = target.id;
  document.getElementById('pageTitle').textContent = target.label;
  document.getElementById('pageSubtitle').textContent = target.subtitle;
  buildSidebar();

  const main = document.getElementById('mainContent');
  try {
    await target.render(main, { user: state.user, search: state.search });
  } catch (err) {
    main.innerHTML = `<div class="inline-alert">${esc(err.message)}</div>`;
  }
}

async function startAuthenticatedSession() {
  if (!getToken()) return;
  try {
    const { usuario } = await api('/api/auth/me');
    state.user = usuario;
    document.getElementById('loginView').classList.add('hidden');
    document.getElementById('appShell').classList.remove('hidden');
    document.getElementById('headerUserName').textContent = usuario.nombre;
    document.getElementById('headerUserRole').textContent = usuario.rol;
    document.getElementById('userAvatar').textContent = usuario.nombre.slice(0, 2).toUpperCase();

    const defaultMod = usuario.rol === 'cliente' ? 'productos' : 'dashboard';
    await navigate(defaultMod);
    await loadNotifications();
  } catch {
    setToken('');
  }
}

function logout() {
  setToken('');
  state.user = null;
  document.getElementById('appShell').classList.add('hidden');
  document.getElementById('loginView').classList.remove('hidden');
}

// Event Listeners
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

document.querySelectorAll('[data-quick-email]').forEach((b) => {
  b.addEventListener('click', () => {
    document.getElementById('loginEmail').value = b.dataset.quickEmail;
    document.getElementById('loginPassword').value = 'Carsystem2026!';
  });
});

document.getElementById('logoutBtn').addEventListener('click', logout);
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

document.getElementById('profileBtn').addEventListener('click', () => {
  openModal('Perfil de Usuario', `
    <div class="form-stack">
      <div><strong>Nombre:</strong> ${esc(state.user.nombre)}</div>
      <div><strong>Correo:</strong> ${esc(state.user.correo)}</div>
      <div><strong>Rol activo:</strong> <span class="pill pill-info">${esc(state.user.rol)}</span></div>
      <p class="muted">Los módulos visibles y acciones permitidas se aplican tanto en interfaz como en el backend Express (Control 1 y 2).</p>
    </div>
  `);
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
