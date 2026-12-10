import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../auth/auth-context.js';
import { FormCard, PageHeader } from '../components/AdminComponents.jsx';

export function AdminPasswordChangePage() {
  const auth = useAuth(); const location = useLocation(); const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState(''); const [newPassword, setNewPassword] = useState(''); const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false);
  const submit = async (event) => {
    event.preventDefault(); setError('');
    if (newPassword.length < 12 || new TextEncoder().encode(newPassword).length > 72) { setError('Use 12 to 72 characters. UTF-8 encoding must not exceed 72 bytes.'); return; }
    if (newPassword !== confirmation) { setError('The new passwords do not match.'); return; }
    setBusy(true);
    try {
      await api.post('/admin/auth/change-password', { currentPassword, newPassword });
      await auth.refreshProfile(); setDone(true);
      const target = location.state?.from;
      navigate(typeof target === 'string' && target.startsWith('/admin/') && target !== '/admin/change-password' ? target : '/admin', { replace: true });
    } catch (e) { setError(e?.response?.data?.error?.message || e?.message || 'Unable to update your password.'); }
    finally { setBusy(false); }
  };
  return <main className="admin-page"><PageHeader title="Change Your Password" subtitle={auth.user?.mustChangePassword ? 'Set a new password before opening the Admin panel.' : 'Update the password for your staff account.'} />
    <FormCard title={done ? 'Password updated' : 'Password change'}>{done ? <p role="status">Your password is updated. You can continue using the Admin panel.</p> : <form className="content-form" onSubmit={submit}>
      <label>Current password<input type="password" autoComplete="current-password" required maxLength={200} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></label>
      <label>New password<input type="password" autoComplete="new-password" required minLength={12} maxLength={72} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /><small>Use 12 to 72 characters.</small></label>
      <label>Confirm new password<input type="password" autoComplete="new-password" required minLength={12} maxLength={72} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></label>
      {error && <p role="alert">{error}</p>}<button type="submit" className="button" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
    </form>}</FormCard>
  </main>;
}
