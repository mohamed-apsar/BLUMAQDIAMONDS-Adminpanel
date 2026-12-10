import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar, Topbar, AdminFooter } from '../components/AdminChrome.jsx';
import { useAuth } from '../auth/auth-context.js';

export function AdminLayout() {
  const auth = useAuth();
  const { pathname } = useLocation();
  const [compact, setCompact] = useState(false);
  const [mobilePath, setMobilePath] = useState(null);
  const mobileOpen = mobilePath === pathname;
  const closeMobile = () => setMobilePath(null);

  return <div className={['admin-shell', compact && 'compact', mobileOpen && 'mobile-open'].filter(Boolean).join(' ')}>
    <Topbar compact={compact} mobileOpen={mobileOpen} onCompact={() => setCompact(!compact)}
      onMobile={() => setMobilePath(mobileOpen ? null : pathname)} />
    <Sidebar activePath={pathname} onNavigate={closeMobile} hasPermission={auth.hasPermission} />
    {mobileOpen && <button className="sidebar-overlay" aria-label="Close navigation overlay" onClick={closeMobile} />}
    <div className="workspace">
      <main className="workspace-content"><Outlet /></main>
      <AdminFooter />
    </div>
  </div>;
}
