import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { api, setToken } from './api';

function useForm() {
  const [values, set] = useState({ name: '', email: '', password: '', code: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (key, label, type = 'text', extra = {}) => (
    <label className="block text-sm">{label}
      <input className={`field ${key === 'code' ? 'code' : ''}`} type={type} required value={values[key]}
        onChange={e => set({ ...values, [key]: e.target.value })} {...extra} />
    </label>
  );

  
  const submit = fn => async e => {
    e.preventDefault(); setError(''); setBusy(true);
    try { await fn(values); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return { field, submit, error, busy };
}
const codeProps = { inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 6, pattern: '\\d{6}' };

function Card({ title, note, error, busy, action, onSubmit, children, footer }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-xl border-t-8 border-[#0d4f4a] bg-white p-7">
        <h1 className="mb-2 text-2xl font-bold">{title}</h1>
        {note && <p className="mb-3 text-sm text-slate-600">{note}</p>}
        <form onSubmit={onSubmit} className="space-y-5">
          {children}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button className="btn" disabled={busy}>{action}</button>
        </form>
        <div className="mt-5 flex justify-between text-sm">{footer}</div>
      </div>
    </main>
  );
}

export function Login({ setUser }) {
  const f = useForm();
  const [step, setStep] = useState(1);
  const note = useLocation().state?.note;
  return (
    <Card title={step === 1 ? 'Sign in' : 'Check your email'} note={step === 1 ? note : 'Enter the 6-digit code.'}
      error={f.error} busy={f.busy} action={step === 1 ? 'Send code' : 'Sign in'}
      onSubmit={f.submit(async v => {
        if (step === 1) { await api('/auth/login', 'POST', v); return setStep(2); }
        const d = await api('/auth/verify-otp', 'POST', v);
        setToken(d.accessToken); setUser(d.user);
      })}
      footer={step === 1
        ? <><Link className="link" to="/register">Create account</Link><Link className="link" to="/forgot-password">Forgot password?</Link></>
        : <button type="button" className="link" onClick={() => setStep(1)}>Back</button>}>
      {step === 1
        ? <>{f.field('email', 'Email', 'email')}{f.field('password', 'Password', 'password')}</>
        : f.field('code', 'Code', 'text', codeProps)}
    </Card>
  );
}

export function Register() {
  const f = useForm(), go = useNavigate();
  return (
    <Card title="Create account" error={f.error} busy={f.busy} action="Create account"
      onSubmit={f.submit(async v => { const d = await api('/auth/register', 'POST', v); go('/login', { state: { note: d.message } }); })}
      footer={<Link className="link" to="/login">I have an account</Link>}>
      {f.field('name', 'Name')}{f.field('email', 'Email', 'email')}
      {f.field('password', 'Password (10+ characters, mixed case, a number)', 'password', { minLength: 10, autoComplete: 'new-password' })}
    </Card>
  );
}

export function Forgot() {
  const f = useForm(), go = useNavigate();
  const [step, setStep] = useState(1);
  return (
    <Card title="Reset password" note={step === 2 && 'If that account exists, we sent it a code.'}
      error={f.error} busy={f.busy} action={step === 1 ? 'Send code' : 'Change password'}
      onSubmit={f.submit(async v => {
        if (step === 1) { await api('/auth/forgot-password', 'POST', v); return setStep(2); }
        const d = await api('/auth/reset-password', 'POST', v);
        go('/login', { state: { note: d.message } });
      })}
      footer={<Link className="link" to="/login">Back to sign in</Link>}>
      {step === 1 ? f.field('email', 'Email', 'email')
        : <>{f.field('code', 'Code', 'text', codeProps)}{f.field('password', 'New password', 'password', { autoComplete: 'new-password' })}</>}
    </Card>
  );
}
