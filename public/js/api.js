let authToken = sessionStorage.getItem('cs_jwt') || '';
let onUnauthorized = null;

export function setToken(token) {
  authToken = token || '';
  if (authToken) sessionStorage.setItem('cs_jwt', authToken);
  else sessionStorage.removeItem('cs_jwt');
}

export function getToken() {
  return authToken;
}

export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export async function api(path, options = {}) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 401 && onUnauthorized && !path.startsWith('/api/auth/login')) {
      onUnauthorized();
    }
    throw new Error(data?.error?.message || `Error HTTP ${res.status}`);
  }
  return data;
}
