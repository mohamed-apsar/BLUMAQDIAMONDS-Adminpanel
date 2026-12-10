import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/auth-context.js';
import logo from '../assets/admin-logo.png';

export function AdminLogin() {
  const auth = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (auth.loading) return <main className="auth-loading" aria-label="Checking Admin session"><span /></main>;
  if (auth.user) return <Navigate to="/admin" replace />;

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200 || !password || password.length > 200) {
      setError('Enter a valid email address and password.');
      return;
    }
    setBusy(true);
    try {
      const user = await auth.login({ email: email.trim(), password });
      const next = location.state?.from;
      navigate(user.mustChangePassword ? '/admin/change-password' : typeof next === 'string' && next.startsWith('/admin/') && next !== '/admin/auth/login' ? next : '/admin', { replace: true, state: user.mustChangePassword ? { from: next } : undefined });
    } catch {
      setError('Unable to sign in with those details. Please try again.');
    } finally { setBusy(false); }
  }

  return <main className="login-page">
    <section className="login-card" aria-labelledby="login-title">
      <img className="login-logo" src={logo} alt="Blumaq Diamonds" />
      <p className="login-eyebrow">ADMIN PANEL</p>
      <h1 id="login-title">Welcome back</h1>
      <p className="login-description">Sign in with your staff account to continue.</p>
      <form onSubmit={submit} noValidate>
        <label htmlFor="staff-email">Email address</label>
        <input id="staff-email" name="email" type="email" autoComplete="username" maxLength={200} required
          value={email} onChange={(event) => setEmail(event.target.value)} />
        <label htmlFor="staff-password">Password</label>
        <div className="login-password">
          <input id="staff-password" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" maxLength={200} required
            value={password} onChange={(event) => setPassword(event.target.value)} />
          <button type="button" className="password-toggle" aria-label={visible ? 'Hide password' : 'Show password'}
            onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button>
        </div>
        {error && <p className="login-error" role="alert">{error}</p>}
        <button className="login-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </section>
  </main>;
}
