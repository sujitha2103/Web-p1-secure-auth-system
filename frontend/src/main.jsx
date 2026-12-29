import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { refresh } from './api';
import { Login, Register, Forgot } from './AuthPages';
import Dashboard from './Dashboard';
import './index.css';

function App() {
  const [user, setUser] = useState(undefined);
  useEffect(() => { refresh().then(d => setUser(d.user)).catch(() => setUser(null)); }, []);
  if (user === undefined) return <p className="p-8">Loading…</p>;
  const guest = page => (user ? <Navigate to="/" replace /> : page);
  return (
    <Routes>
      <Route path="/" element={user ? <Dashboard user={user} setUser={setUser} /> : <Navigate to="/login" replace />} />
      <Route path="/login" element={guest(<Login setUser={setUser} />)} />
      <Route path="/register" element={guest(<Register />)} />
      <Route path="/forgot-password" element={guest(<Forgot />)} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
createRoot(document.getElementById('root')).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);
