import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronsLeft, House, Image, Menu, Search, Settings, UserRound, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { menu, menuPath } from '../routes/catalog.js';
import logo from '../assets/admin-logo.png';
import { useAuth } from '../auth/auth-context.js';
import { localAdminBypass } from '../auth/auth-context.js';
import { requiredPermission } from '../routes/catalog.js';

export function AdminProfileDropdown() {
  const auth = useAuth();
  const details = useRef(null);
  useEffect(() => {
    function closeOutside(event) {
      if (!details.current?.contains(event.target)) details.current?.removeAttribute('open');
    }
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, []);
  return <details className="profile" ref={details} onKeyDown={(event) => {
    if (event.key === 'Escape') {
      details.current.open = false;
      details.current.querySelector('summary').focus();
    }
  }}>
    <summary><ChevronDown size={14} aria-hidden="true" />
      <span><strong>{auth.user?.name || 'Admin'}</strong><small>{auth.user?.email || (localAdminBypass ? 'Login disabled' : 'Staff account')}</small></span>
      <span className="profile-avatar"><Image size={17} aria-hidden="true" /></span>
    </summary>
    {!localAdminBypass && <div className="profile-menu">
      <Link to="/admin/profile" onClick={() => { details.current.open = false; }}>Profile</Link>
      <button type="button" onClick={async () => { details.current.open = false; await auth.logout(); }}>Sign out</button>
    </div>}
  </details>;
}

export function Topbar({ compact, mobileOpen, onCompact, onMobile }) {
  return <header className="topbar">
    <div className="topbar-brand">
      <Link to="/admin" aria-label="Blumaq Diamonds dashboard"><img src={logo} alt="Blumaq Diamonds" /></Link>
      <button className="desktop-toggle icon-button" onClick={onCompact} type="button"
        aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'} aria-controls="admin-sidebar"
        aria-expanded={!compact}><ChevronsLeft size={18} /></button>
      <button className="mobile-toggle icon-button" onClick={onMobile} type="button"
        aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'} aria-controls="admin-sidebar"
        aria-expanded={mobileOpen}>{mobileOpen ? <X size={22} /> : <Menu size={22} />}</button>
    </div>
    <AdminProfileDropdown />
  </header>;
}

export function SidebarMenu({ activePath, query, onNavigate, hasPermission }) {
  const [choices, setChoices] = useState({});
  const active = menuPath(activePath);
  const term = query.trim().toLowerCase();
  const matches = (entry) => entry.label.toLowerCase().includes(term);
  const allowed = (entry) => !requiredPermission(entry.path || '') || hasPermission(requiredPermission(entry.path || ''));
  const sections = menu.map(([heading, entries]) =>
    [heading, entries.map((entry) => entry.children
      ? { ...entry, children: entry.children.filter(allowed) }
      : entry).filter((entry) => allowed(entry) && (matches(entry) || entry.children?.some(matches)) && (!entry.children || entry.children.length))])
    .filter(([, entries]) => entries.length);

  function renderLink(entry, child = false) {
    const selected = entry.path === active;
    return <Link key={entry.path} to={entry.path} onClick={onNavigate} title={entry.label}
      className={['nav-row', child && 'nav-child', selected && 'is-active'].filter(Boolean).join(' ')}
      aria-current={entry.path === activePath.replace(/\/+$/, '') ? 'page' : undefined}>
      {entry.icon && <entry.icon aria-hidden="true" />}<span className="nav-label">{entry.label}</span>
    </Link>;
  }

  return <nav aria-label="Admin navigation" className="sidebar-menu">
    {!sections.length && <p className="nav-empty">No matching menu items</p>}
    {sections.map(([heading, entries]) => <section key={heading} className="nav-section">
      {heading && <h2>{heading}</h2>}
      {entries.map((entry) => {
        if (!entry.children) return renderLink(entry);
        const selected = entry.children.some(({ path }) => path === active);
        const choice = choices[entry.label];
        const open = Boolean(term) || (choice?.path === activePath ? choice.open : selected);
        const id = 'nav-' + entry.children[0].path.replaceAll('/', '-');
        const children = term && !matches(entry) ? entry.children.filter(matches) : entry.children;
        return <div key={entry.label}>
          <button type="button" title={entry.label} aria-expanded={open} aria-controls={id}
            className={'nav-row nav-group' + (selected ? ' is-active' : '')}
            onClick={() => setChoices({ ...choices, [entry.label]: { path: activePath, open: !open } })}>
            <entry.icon aria-hidden="true" /><span className="nav-label">{entry.label}</span>
            <ChevronDown className="nav-chevron" aria-hidden="true" />
          </button>
          <div id={id} hidden={!open}>{children.map((child) => renderLink(child, true))}</div>
        </div>;
      })}
    </section>)}
  </nav>;
}

export function Sidebar({ activePath, onNavigate, hasPermission }) {
  const [query, setQuery] = useState('');
  const sidebar = useRef(null);
  useEffect(() => {
    const selected = sidebar.current?.querySelector('[aria-current="page"], .nav-row.is-active');
    selected?.scrollIntoView({ block: 'nearest' });
  }, [activePath]);
  return <aside className="sidebar" id="admin-sidebar" ref={sidebar} onKeyDown={(event) => {
    if (event.key === 'Escape') onNavigate();
  }}>
    <label className="sidebar-search"><Search aria-hidden="true" size={18} />
      <input type="search" placeholder="Search Menu..." aria-label="Search menu"
        value={query} onChange={(event) => setQuery(event.target.value)} />
    </label>
    <SidebarMenu activePath={activePath} query={query} hasPermission={hasPermission} onNavigate={() => {
      setQuery('');
      onNavigate();
    }} />
  </aside>;
}

export function AdminFooter() {
  return <footer className="admin-footer">
    <div className="footer-credit">
      <span>© Blumaq Diamonds.</span>
      <span>Copyright 2024 <span className="footer-credit-link">Blue Maq</span>. Developed by <span className="footer-credit-link">Bhive Technologies</span></span>
    </div>
    <div className="footer-links">
      <Link to="/admin/business-settings/web-config"><Settings size={17} /> Business Setup</Link>
      <Link to="/admin/profile"><UserRound size={17} /> Profile</Link>
      <Link to="/admin"><House size={17} /> Home</Link>
      <span className="version-label">Software Version</span>
    </div>
  </footer>;
}
