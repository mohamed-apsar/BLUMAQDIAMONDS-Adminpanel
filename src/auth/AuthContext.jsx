import { useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import api from '../api/client.js';
import { AuthContext, localAdminBypass, useAuth } from './auth-context.js';

const localAdmin = { name: 'Local Admin', email: '', isSuperAdmin: true, permissions: [], mustChangePassword: false };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(localAdminBypass ? localAdmin : null);
  const [loading, setLoading] = useState(!localAdminBypass);
  useEffect(() => {
    if (localAdminBypass) return undefined;
    let active = true;
    const onExpired = () => { if (active) setUser(null); };
    window.addEventListener('admin:session-expired', onExpired);
    api.auth.me().then((profile) => { if (active) setUser(profile); })
      .catch(() => { if (active) setUser(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; window.removeEventListener('admin:session-expired', onExpired); };
  }, []);
  const value = useMemo(() => ({
    user, loading,
    async login(credentials) {
      if (localAdminBypass) { setUser(localAdmin); return localAdmin; }
      const profile = await api.auth.login(credentials);
      const restored = await api.auth.me();
      setUser(restored || profile);
      return restored || profile;
    },
    async refreshProfile() {
      if (localAdminBypass) return localAdmin;
      const profile = await api.auth.me();
      setUser(profile);
      return profile;
    },
    async logout() {
      if (localAdminBypass) return;
      try { await api.auth.logout(); } finally { api.auth.clearCsrf(); setUser(null); }
    },
    hasPermission(permission) { return Boolean(localAdminBypass || user?.isSuperAdmin || user?.permissions?.includes(permission)); },
  }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function ProtectedRoute({ permission, children }) {
  const auth = useAuth();
  const location = useLocation();
  if (localAdminBypass) return children;
  if (auth.loading) return <main className="auth-loading" aria-label="Checking Admin session"><span /></main>;
  if (!auth.user) return <Navigate to="/admin/auth/login" replace state={{ from: location.pathname }} />;
  if (auth.user.mustChangePassword && location.pathname !== '/admin/change-password') return <Navigate to="/admin/change-password" replace state={{ from: location.pathname }} />;
  if (permission && !auth.hasPermission(permission)) return <main className="forbidden-page" role="alert"><h1>Access denied</h1><p>Your staff role does not allow this page.</p></main>;
  return children;
}
