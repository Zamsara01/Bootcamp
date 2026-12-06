export function esc(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function cop(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return '$0';
  return `$${Math.round(num).toLocaleString('es-CO')} COP`;
}

export function fmtDate(val) {
  if (!val) return '-';
  return String(val).slice(0, 10);
}

export function toast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

export function openModal(title, htmlContent) {
  document.getElementById('modalTitle').textContent = title;
  const body = document.getElementById('modalBody');
  body.innerHTML = htmlContent;
  document.getElementById('modalBackdrop').classList.remove('hidden');
  return body;
}

export function closeModal() {
  document.getElementById('modalBackdrop').classList.add('hidden');
  document.getElementById('modalBody').innerHTML = '';
}

export function confirmAction(title, message, onConfirm) {
  const body = openModal(
    title,
    `<p>${esc(message)}</p>
     <div style="display:flex;justify-content:flex-end;gap:0.6rem;margin-top:1.25rem;">
       <button type="button" class="btn btn-secondary" id="confirmCancelBtn">Cancelar</button>
       <button type="button" class="btn btn-primary" id="confirmOkBtn">Confirmar</button>
     </div>`
  );
  body.querySelector('#confirmCancelBtn').addEventListener('click', closeModal);
  body.querySelector('#confirmOkBtn').addEventListener('click', async () => {
    closeModal();
    await onConfirm();
  });
}

export function paginate(items, page = 1, pageSize = 10) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    slice: items.slice(start, start + pageSize),
    page: safePage,
    totalPages,
    total: items.length,
  };
}

export function renderPagination(container, meta, onPageChange) {
  if (meta.total <= 10) return;
  const div = document.createElement('div');
  div.className = 'pagination';
  div.innerHTML = `
    <span>Mostrando página ${meta.page} de ${meta.totalPages} (${meta.total} registros)</span>
    <div class="pagination-btns">
      <button class="btn btn-secondary btn-sm" ${meta.page <= 1 ? 'disabled' : ''} data-p="${meta.page - 1}">Anterior</button>
      <button class="btn btn-secondary btn-sm" ${meta.page >= meta.totalPages ? 'disabled' : ''} data-p="${meta.page + 1}">Siguiente</button>
    </div>
  `;
  div.querySelectorAll('[data-p]').forEach((btn) => {
    btn.addEventListener('click', () => onPageChange(Number(btn.dataset.p)));
  });
  container.appendChild(div);
}
