import { useCallback, useEffect, useState } from 'react';
import { api, setToken } from './api';

export default function Dashboard({ user, setUser }) {
  const [sessions, setSessions] = useState([]);
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');

  const leave = () => { setToken(null); setUser(null); };
  const load = useCallback(async () => {
    try {
      setSessions(await api('/sessions'));
      if (user.role === 'admin') setUsers(await api('/admin/users'));
    } catch (e) { e.status === 401 ? leave() : setError(e.message); }
  }, [user.role]);
  useEffect(() => { load(); }, [load]);

  const act = async fn => { setError(''); try { await fn(); await load(); } catch (e) { setError(e.message); } };
  const logout = async () => { try { await api('/auth/logout', 'POST'); leave(); } catch (e) { setError(e.message); } };
  const row = 'flex items-center justify-between gap-3 border-b border-slate-200 py-3';

  return (
    <main className="mx-auto max-w-2xl p-4">
      <header className="flex items-center justify-between rounded-xl bg-[#0d4f4a] p-5 text-white">
        <div><h1 className="text-xl font-bold">{user.name}</h1><p className="break-all text-sm">{user.email}, {user.role}</p></div>
        <button onClick={logout} className="rounded border border-white px-3 py-2 text-sm">Sign out</button>
      </header>
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
      <section className="mt-6 rounded-xl bg-white p-5">
        <h2 className="font-bold">Where you’re signed in</h2>
        {sessions.map(s => (
          <div key={s.id} className={row}>
            <div className="min-w-0 text-sm"><p className="truncate">{s.userAgent || 'Unknown device'}</p>
              <p className="text-slate-500">Last active {new Date(s.lastUsed).toLocaleString()}</p></div>
            {s.current ? <span className="text-sm">This device</span>
              : <button className="link text-sm" onClick={() => act(() => api(`/sessions/${s.id}`, 'DELETE'))}>End session</button>}
          </div>
        ))}
      </section>
      {user.role === 'admin' && (
        <section className="mt-6 rounded-xl bg-white p-5">
          <h2 className="font-bold">Users</h2>
          {users.map(u => (
            <div key={u.id} className={row}>
              <span className="min-w-0 truncate text-sm">{u.name} ({u.email})</span>
              <select aria-label={`Role for ${u.email}`} value={u.role} disabled={u.id === user.id}
                onChange={e => act(() => api(`/admin/users/${u.id}/role`, 'PATCH', { role: e.target.value }))}>
                <option value="user">user</option><option value="admin">admin</option>
              </select>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
