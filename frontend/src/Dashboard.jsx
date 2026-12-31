import { useCallback, useEffect, useState } from 'react';
import { api, setToken } from './api';

const gradient = { background: 'linear-gradient(135deg, #4f46e5, #9333ea, #db2777)' };
const card = 'rounded-3xl bg-white p-6 shadow-xl';

export default function Dashboard({ user, setUser }) {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const admin = user.role === 'admin';

  const load = useCallback(async () => {
    if (!admin) return;
    try { setUsers(await api('/admin/users')); }
    catch (e) {
      if (e.status === 401) { setToken(null); setUser(null); }
      else setError(e.message);
    }
  }, [admin, setUser]);
  useEffect(() => { load(); }, [load]);

  const logout = async () => {
    try { await api('/auth/logout', 'POST'); setToken(null); setUser(null); }
    catch (e) { setError(e.message); }
  };
  const changeRole = async (id, role) => {
    setError('');
    try { await api(`/admin/users/${id}/role`, 'PATCH', { role }); await load(); }
    catch (e) { setError(e.message); }
  };

  const admins = users.filter(u => u.role === 'admin').length;
  const stats = admin
    ? [['👥', 'Total users', users.length], ['🛡️', 'Admins', admins], ['🙂', 'Normal users', users.length - admins]]
    : [['🙂', 'Your role', 'User'], ['📧', 'Email', 'Verified'], ['🔐', 'OTP login', 'On']];
  const shown = users.filter(u => `${u.name} ${u.email}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="min-h-screen p-4 text-indigo-950 md:p-8" style={gradient}>
      <main className="mx-auto max-w-4xl space-y-5">
        <nav className="flex items-center justify-between text-white">
          <p className="text-2xl font-bold">🔒 SecureAuth</p>
          <button onClick={logout} className="cursor-pointer rounded-full bg-white px-5 py-2 font-bold text-purple-700">Sign out</button>
        </nav>

        <header className={`${card} flex items-center gap-4`}>
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-2xl font-bold text-white" style={gradient}>
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold">Welcome, {user.name}</h1>
            <p className="break-all text-slate-600">{user.email}</p>
          </div>
        </header>
        {error && <p role="alert" className="rounded-xl bg-white p-3 text-red-700">{error}</p>}

        <div className="grid gap-5 sm:grid-cols-3">
          {stats.map(([icon, label, value]) => (
            <div key={label} className={`${card} text-center`}>
              <p className="text-3xl">{icon}</p>
              <p className="mt-2 text-3xl font-bold text-purple-700">{value}</p>
              <p className="text-sm text-slate-600">{label}</p>
            </div>
          ))}
        </div>

        <section className={card}>
          <h2 className="mb-3 text-lg font-bold">Security features</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {['Password hashing', 'OTP verification', 'JWT authentication', 'Role-based access'].map(f => (
              <p key={f} className="rounded-xl bg-purple-50 p-4">✅ {f}</p>
            ))}
          </div>
        </section>

        {admin && (
          <section className={card}>
            <h2 className="text-lg font-bold">Manage users</h2>
            <input aria-label="Search users" placeholder="Search by name or email" value={search}
              onChange={e => setSearch(e.target.value)} className="my-3 w-full rounded-xl border-2 border-purple-200 p-3" />
            {shown.map(u => (
              <div key={u.id} className="flex items-center justify-between gap-3 border-b border-purple-100 py-3">
                <span className="min-w-0 truncate">{u.name} ({u.email})</span>
                <select aria-label={`Role for ${u.email}`} value={u.role} disabled={u.id === user.id}
                  onChange={e => changeRole(u.id, e.target.value)} className="rounded-lg border border-purple-200 p-1">
                  <option value="user">user</option><option value="admin">admin</option>
                </select>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}