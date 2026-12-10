import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../auth/auth-context.js';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FormCard,
  LoadingState,
  PageHeader,
  Pagination,
  SearchBar,
  TabNavigation,
} from '../components/AdminComponents.jsx';
import { pageTabs } from '../routes/catalog.js';

const PAGE_SIZE = 25;
const errorText = (error) => error?.response?.data?.error?.message || error?.message || 'The request could not be completed.';

function RouteTabs({ path, label }) {
  const tabs = pageTabs(path);
  return tabs ? <TabNavigation tabs={tabs} label={label} /> : null;
}

export function BulkProductsPage() {
  const { hasPermission } = useAuth();
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  const exportProducts = async (event) => {
    event.preventDefault();
    if (!hasPermission('product.export')) return;
    setBusy(true);
    setFeedback('');
    try {
      const response = await api.get('/products/admin/export', {
        params: { q: term.trim() || undefined, status: status || undefined },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'products.csv';
      anchor.click();
      URL.revokeObjectURL(url);
      setFeedback('Product export downloaded. The export is limited to 5,000 rows.');
    } catch (error) {
      setFeedback(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  return <main className="admin-page">
    <PageHeader title="Bulk Product" subtitle="Export a reviewed product CSV. Bulk import and mass updates are unavailable." />
    <RouteTabs path="/admin/bulk/list" label="Bulk product sections" />
    {feedback && <p role="status">{feedback}</p>}
    <FormCard title="Export products">
      <form className="product-filters" onSubmit={exportProducts}>
        <label>Product name or SKU<input type="search" maxLength={120} value={term} onChange={(event) => setTerm(event.target.value)} /></label>
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All non-archived</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
        </select></label>
        <button className="button" disabled={busy || !hasPermission('product.export')}>{busy ? 'Preparing export…' : 'Export CSV'}</button>
      </form>
      {!hasPermission('product.export') && <p role="note">Your role needs the product export permission to download product data.</p>}
    </FormCard>
    <FormCard title="Bulk changes">
      <p>Imports and mass edits are disabled. Product changes must be reviewed and saved through the protected product editor.</p>
    </FormCard>
  </main>;
}

export function WishlistManagementPage() {
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('popular');
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setState('loading');
    setError('');
    try {
      const response = await api.get('/admin/commerce/wishlists', {
        params: { page, limit: PAGE_SIZE, q: query || undefined, sort },
      });
      setRows(response.data.data || []);
      setTotal(response.data.pagination?.total || 0);
      setPages(response.data.pagination?.pages || 0);
      setState('ready');
    } catch (loadError) {
      setError(errorText(loadError));
      setState('error');
    }
  }, [page, query, sort]);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);

  const columns = [
    { key: 'product', label: 'Product', render: (row) => row.product?.name || 'Unavailable product' },
    { key: 'sku', label: 'SKU', render: (row) => row.product?.sku || '—' },
    { key: 'count', label: 'Total in wishlist', render: (row) => Number.isInteger(row.wishlistCount) ? row.wishlistCount : '—' },
  ];

  return <main className="admin-page">
    <PageHeader title="Product In Wishlist" subtitle="Read-only, aggregate counts. Customer identities and wishlists are not exposed." />
    <RouteTabs path="/admin/stock/product-in-wishlist" label="Wishlist sections" />
    <FormCard title={`Wishlisted products (${total})`}>
      <div className="product-filters">
        <SearchBar value={term} onChange={setTerm} onSearch={(value) => { setQuery(value.trim()); setPage(1); }} label="Search product name or SKU" />
        <label>Sort<select aria-label="Sort wishlist products" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
          <option value="popular">Most wishlisted</option><option value="recent">Recently wishlisted</option>
        </select></label>
      </div>
      {state === 'loading' ? <LoadingState /> : state === 'error' ? <ErrorState message={error} onRetry={load} /> : <>
        <DataTable label="Wishlisted products" columns={columns} rows={rows} rowKey={(row) => row.product?._id || row._id} empty={<EmptyState message="No wishlisted products match this search." />} />
        <Pagination page={page} pages={pages} onPage={setPage} />
      </>}
    </FormCard>
  </main>;
}

export function DealManagementPage() {
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [product, setProduct] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setState('loading'); setError('');
    try {
      const [dealsResponse, productResponse] = await Promise.all([
        api.get('/admin/commerce/deals'),
        api.get('/products/admin/list', { params: { page: 1, limit: 100, status: 'published', active: 'true', verification: 'verified', priceVerification: 'verified' } }),
      ]);
      setRows(dealsResponse.data.data || []);
      setTotal(dealsResponse.data.data?.length || 0);
      setProducts(productResponse.data.data || []);
      setState('ready');
    } catch (loadError) { setError(errorText(loadError)); setState('error'); }
  }, []);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);

  const reset = () => { setProduct(''); setDisplayOrder('0'); setEditing(null); };
  const edit = (row) => { setEditing(row); setProduct(row.product?._id || row.product || ''); setDisplayOrder(String(row.displayOrder || 0)); setFeedback(''); };
  const save = async (event) => {
    event.preventDefault();
    if (!hasPermission('promotion.deal_manage')) return;
    if (!product) { setFeedback('Select a verified, published product.'); return; }
    setSaving(true); setFeedback('');
    try {
      const payload = { product, displayOrder: Number(displayOrder) };
      if (editing) await api.put(`/admin/commerce/deals/${editing._id}`, { ...payload, __v: editing.__v });
      else await api.post('/admin/commerce/deals', payload);
      setFeedback('Deal draft saved inactive. Activation and discount behavior are unavailable.');
      reset(); await load();
    } catch (saveError) { setFeedback(errorText(saveError)); }
    finally { setSaving(false); }
  };

  const columns = [
    { key: 'product', label: 'Product', render: (row) => row.product?.name || 'Unavailable product' },
    { key: 'sku', label: 'SKU', render: (row) => row.product?.sku || '—' },
    { key: 'state', label: 'State', render: (row) => row.status === 'active' ? 'Active (read only)' : 'Inactive draft' },
    { key: 'displayOrder', label: 'Display order', render: (row) => row.displayOrder ?? 0 },
    { key: 'actions', label: 'Actions', render: (row) => <button type="button" className="button secondary" disabled={row.status === 'active' || !hasPermission('promotion.deal_manage')} onClick={() => edit(row)}>{row.status === 'active' ? 'Read only' : 'Edit draft'}</button> },
  ];

  return <main className="admin-page">
    <PageHeader title="Deal Of The Day" subtitle="Manage inactive deal drafts. No activation, discount, or pricing behavior is available." />
    <RouteTabs path="/admin/deal/day" label="Deal sections" />
    {feedback && <p role="status">{feedback}</p>}
    {hasPermission('promotion.deal_manage') && <FormCard title={editing ? 'Edit Deal Draft' : 'Add Deal Draft'}>
      <form className="content-form" onSubmit={save}>
        <label>Verified published product<select required value={product} onChange={(event) => setProduct(event.target.value)}>
          <option value="">Select product</option>{products.map((item) => <option key={item._id} value={item._id}>{item.name} ({item.sku})</option>)}
        </select></label>
        <label>Display order<input type="number" min="0" max="10000" value={displayOrder} onChange={(event) => setDisplayOrder(event.target.value)} /></label>
        <button className="button" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save inactive draft' : 'Create inactive draft'}</button>
        {editing && <button className="button secondary" type="button" onClick={reset}>Cancel</button>}
      </form>
    </FormCard>}
    <FormCard title={`Deal drafts (${total})`}>
      {state === 'loading' ? <LoadingState /> : state === 'error' ? <ErrorState message={error} onRetry={load} /> : <>
        <DataTable label="Deal drafts" columns={columns} rows={rows} rowKey={(row) => row._id} empty={<EmptyState message="No inactive deals configured." />} />
      </>}
    </FormCard>
  </main>;
}

export function AdminProfilePage() {
  const { user, refreshProfile } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [version, setVersion] = useState(user?.__v);

  const save = async (event) => {
    event.preventDefault(); setSaving(true); setFeedback(''); setError('');
    try {
      await api.put('/admin/auth/profile', { name: name.trim(), phone: phone.trim() || null, __v: version });
      const refreshed = await refreshProfile();
      setVersion(refreshed.__v);
      setFeedback('Your profile was updated.');
    } catch (saveError) { setError(errorText(saveError)); }
    finally { setSaving(false); }
  };

  return <main className="admin-page">
    <PageHeader title="Profile" subtitle="Update your own staff profile. Account email and access role are managed separately." />
    {feedback && <p role="status">{feedback}</p>}
    {error && <p role="alert">{error}</p>}
    <FormCard title="Staff profile">
      <form className="content-form" onSubmit={save}>
        <label>Full name<input required minLength="1" maxLength="120" value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>Email address<input type="email" value={user?.email || ''} disabled readOnly /></label>
        <label>Phone<input maxLength="30" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
        <label>Account type<input value={user?.isSuperAdmin ? 'Super administrator' : 'Staff'} disabled readOnly /></label>
        <button className="button" disabled={saving || !Number.isInteger(version)}>{saving ? 'Saving…' : 'Save profile'}</button>
      </form>
    </FormCard>
  </main>;
}

export function EnvironmentDiagnosticsPage() {
  const [items, setItems] = useState([]);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setState('loading'); setError('');
    try {
      const response = await api.get('/settings/admin/system/environment');
      setItems(Object.entries(response.data.data || {}).map(([key, value]) => ({ key, value: value ?? 'Not configured' })));
      setState('ready');
    } catch (loadError) { setError(errorText(loadError)); setState('error'); }
  }, []);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);

  return <main className="admin-page">
    <PageHeader title="System Setup" subtitle="Read-only safe diagnostics. Database URIs, usernames, passwords, and tokens are never shown." />
    <RouteTabs path="/admin/business-settings/web-config/environment-setup" label="System setup sections" />
    <FormCard title="Allowlisted environment information">
      {state === 'loading' ? <LoadingState /> : state === 'error' ? <ErrorState message={error} onRetry={load} /> :
        <DataTable label="Safe environment diagnostics" columns={[{ key: 'key', label: 'Setting', render: (row) => row.key.replace(/[A-Z]/g, (letter) => ` ${letter}`).replace(/^./, (letter) => letter.toUpperCase()) }, { key: 'value', label: 'Value' }]} rows={items} rowKey={(row) => row.key} empty={<EmptyState message="No safe environment information is available." />} />}
    </FormCard>
  </main>;
}

export function IntegrationStatusPage() {
  const location = useLocation();
  const [rows, setRows] = useState([]);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setState('loading'); setError('');
    try {
      const response = await api.get('/settings/admin/integrations/status');
      setRows(response.data.data?.providers || []);
      setState('ready');
    } catch (loadError) { setError(errorText(loadError)); setState('error'); }
  }, []);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);
  const activeProvider = useMemo(() => ({
    'sms-module': 'sms', 'mail-config': 'mail', 'payment-methods': 'payment', recaptcha: 'security',
    'google-map-apis': 'maps', 'push-notification-setup': 'push', 'social-media-login': 'login',
  }[location.pathname.split('/').at(-1)]), [location.pathname]);
  const filtered = rows.filter((row) => row.category === activeProvider);
  const columns = [
    { key: 'provider', label: 'Provider' },
    { key: 'configured', label: 'Configuration', render: (row) => row.configured ? 'Stored (credentials hidden)' : 'Not configured' },
    { key: 'active', label: 'Status', render: (row) => row.active ? 'Marked active (not connection-verified)' : 'Inactive' },
    { key: 'mode', label: 'Mode', render: (row) => row.mode || '—' },
  ];

  return <main className="admin-page">
    <PageHeader title="3rd Party" subtitle="Read-only provider status. Credentials, connection tests, and live integrations are unavailable." />
    <RouteTabs path={location.pathname} label="Third-party setup sections" />
    {state === 'loading' ? <LoadingState /> : state === 'error' ? <ErrorState message={error} onRetry={load} /> : <FormCard title="Provider status">
      <DataTable label="Provider status" columns={columns} rows={filtered} rowKey={(row) => row.provider} empty={<EmptyState message="No provider status is available for this section." />} />
    </FormCard>}
  </main>;
}

export function DeferredSystemSetupPage() {
  const location = useLocation();
  const tabs = pageTabs(location.pathname);
  const tabLabel = tabs?.find((tab) => tab.path === location.pathname)?.label || 'System Setup';
  const detail = {
    '/admin/business-settings/web-config/generate-site-map': 'A canonical customer-site URL and sitemap publication workflow are not configured. No sitemap will be generated or deployed here.',
    '/admin/business-settings/web-config/currency-setup': 'Currency conversion and display rules require an approved currency and rate policy before configuration is available.',
    '/admin/business-settings/web-config/languages': 'Customer language coverage and translation sources have not been approved.',
    '/admin/business-settings/web-config/clean-database': 'Database cleaning is disabled. No destructive data action is available from Admin.',
  }[location.pathname] || 'This system setup action is not available until its configuration and security requirements are approved.';
  return <main className="admin-page">
    <PageHeader title="System Setup" subtitle={tabLabel} />
    <RouteTabs path={location.pathname} label="System setup sections" />
    <FormCard title="Unavailable action"><p role="note">{detail}</p></FormCard>
  </main>;
}
