let token = null, pending = null;
export const setToken = t => { token = t; };

async function call(path, method, body) {
  const res = await fetch('/api' + path, {
    method, credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || 'Request failed'), { status: res.status });
  return data;
}

// One refresh at a time (also across tabs), because refresh tokens are single use
export function refresh() {
  const run = async () => { const d = await call('/auth/refresh', 'POST'); token = d.accessToken; return d; };
  pending ||= (navigator.locks ? navigator.locks.request('refresh', run) : run()).finally(() => { pending = null; });
  return pending;
}

export async function api(path, method = 'GET', body) {
  try { return await call(path, method, body); }
  catch (e) {
    if (e.status !== 401 || path.startsWith('/auth')) throw e;
    await refresh();
    return call(path, method, body);
  }
}
