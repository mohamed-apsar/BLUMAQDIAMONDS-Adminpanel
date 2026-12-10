import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../auth/auth-context.js';
import { DataTable, EmptyState, ErrorState, FormCard, LoadingState, PageHeader, Pagination, SearchBar } from '../components/AdminComponents.jsx';

const LIMIT = 20;
const BANNER_TYPES = ['hero', 'promo_duo', 'poster', 'education', 'listing', 'campaign'];
const assetId = (asset) => typeof asset === 'string' ? asset : asset?._id || '';
const errorText = (error) => error?.response?.data?.error?.message || error?.message || 'The request could not be completed.';
const assetUrl = (asset) => asset?._id ? `${api.defaults.baseURL}/assets/${asset._id}/s` : '';

function BannerSetup() {
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState([]);
  const [assets, setAssets] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ type: 'hero', image: '', mobileImage: '', smallTitle: '', bigTitle: '', description: '', button1Name: '', button1Link: '', button2Name: '', button2Link: '', displayOrder: 0, theme: 'navy' });

  const load = useCallback(async () => {
    setState('loading'); setError('');
    try {
      const [list, media] = await Promise.all([
        api.get('/admin/content/banners', { params: { page, limit: LIMIT, q: query || undefined, type: typeFilter || undefined } }),
        api.get('/assets/admin/list', { params: { assetType: 'banner', limit: 100 } }),
      ]);
      setRows(list.data.data || []); setTotal(list.data.pagination?.total || 0); setPages(list.data.pagination?.pages || 0);
      setAssets(media.data.data || []); setState('ready');
    } catch (err) { setError(errorText(err)); setState('error'); }
  }, [page, query, typeFilter]);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);

  const startCreate = () => { setEditing(null); setFormOpen(true); setForm({ type: 'hero', image: '', mobileImage: '', smallTitle: '', bigTitle: '', description: '', button1Name: '', button1Link: '', button2Name: '', button2Link: '', displayOrder: total, theme: 'navy' }); setMessage(''); };
  const startEdit = (row) => { setEditing(row); setFormOpen(true); setForm({ type: row.type, image: assetId(row.image), mobileImage: assetId(row.mobileImage), smallTitle: row.smallTitle || '', bigTitle: row.bigTitle || '', description: row.description || '', button1Name: row.button1?.name || '', button1Link: row.button1?.link || '', button2Name: row.button2?.name || '', button2Link: row.button2?.link || '', displayOrder: row.displayOrder || 0, theme: row.layout?.theme || 'navy' }); setMessage(''); };
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const save = async (event) => {
    event.preventDefault(); setSaving(true); setMessage('');
    const payload = {
      type: form.type,
      ...(form.image ? { image: form.image } : {}), ...(form.mobileImage ? { mobileImage: form.mobileImage } : {}),
      smallTitle: form.smallTitle, bigTitle: form.bigTitle, description: form.description,
      displayOrder: Number(form.displayOrder), layout: { theme: form.theme },
      ...(form.button1Name || form.button1Link ? { button1: { name: form.button1Name, link: form.button1Link } } : {}),
      ...(form.button2Name || form.button2Link ? { button2: { name: form.button2Name, link: form.button2Link } } : {}),
    };
    try {
      if (editing) await api.put(`/admin/content/banners/${editing._id}`, { ...payload, version: editing.__v });
      else await api.post('/admin/content/banners', payload);
      setMessage('Banner draft saved. Publication and scheduling are not available.'); setEditing(null); setFormOpen(false); await load();
    } catch (err) { setMessage(errorText(err)); }
    finally { setSaving(false); }
  };

  const columns = [
    { key: 'image', label: 'Image', render: (row) => row.image?._id ? <img src={assetUrl(row.image)} alt="" width="56" height="56" /> : 'No image' },
    { key: 'type', label: 'Type' }, { key: 'title', label: 'Title', render: (row) => row.bigTitle || row.smallTitle || '—' },
    { key: 'order', label: 'Display order', render: (row) => row.displayOrder ?? 0 },
    { key: 'publication', label: 'State', render: (row) => row.published ? 'Published (read-only)' : 'Draft' },
    { key: 'actions', label: 'Actions', render: (row) => <button type="button" className="button secondary" disabled={row.published || !hasPermission('banner.update')} onClick={() => startEdit(row)}>{row.published ? 'Read only' : 'Edit draft'}</button> },
  ];

  return <main className="admin-page"><PageHeader title="Banner" subtitle="Review and edit draft banners. Publishing and scheduling controls are unavailable."><button type="button" className="button" disabled={!hasPermission('banner.create')} onClick={startCreate}>Create banner draft</button></PageHeader>
    {message && <p role="status">{message}</p>}
    {formOpen && <FormCard title={editing ? 'Edit Banner Draft' : 'Create Banner Draft'}><form className="content-form" onSubmit={save}>
      <label>Banner type<select value={form.type} onChange={(event) => setField('type', event.target.value)}>{BANNER_TYPES.map((value) => <option key={value} value={value}>{value.replace('_', ' ')}</option>)}</select></label>
      <label>Main image<select value={form.image} onChange={(event) => setField('image', event.target.value)}><option value="">No image</option>{assets.map((asset) => <option key={asset._id} value={asset._id}>{asset.filename}</option>)}</select></label>
      <label>Mobile image<select value={form.mobileImage} onChange={(event) => setField('mobileImage', event.target.value)}><option value="">Use main image / no mobile image</option>{assets.map((asset) => <option key={asset._id} value={asset._id}>{asset.filename}</option>)}</select></label>
      <label>Small title<input maxLength={120} value={form.smallTitle} onChange={(event) => setField('smallTitle', event.target.value)} /></label>
      <label>Title<input maxLength={180} value={form.bigTitle} onChange={(event) => setField('bigTitle', event.target.value)} /></label>
      <label>Description<textarea maxLength={1000} value={form.description} onChange={(event) => setField('description', event.target.value)} /></label>
      <label>Display order<input type="number" min="0" max="100" value={form.displayOrder} onChange={(event) => setField('displayOrder', event.target.value)} /></label>
      <label>Theme<select value={form.theme} onChange={(event) => setField('theme', event.target.value)}><option value="navy">Navy</option><option value="teal">Teal</option><option value="photo">Photo</option></select></label>
      <label>Button 1 label<input maxLength={80} value={form.button1Name} onChange={(event) => setField('button1Name', event.target.value)} /></label>
      <label>Button 1 link<input maxLength={500} value={form.button1Link} onChange={(event) => setField('button1Link', event.target.value)} /></label>
      <label>Button 2 label<input maxLength={80} value={form.button2Name} onChange={(event) => setField('button2Name', event.target.value)} /></label>
      <label>Button 2 link<input maxLength={500} value={form.button2Link} onChange={(event) => setField('button2Link', event.target.value)} /></label>
      <button className="button" disabled={saving || (editing ? !hasPermission('banner.update') : !hasPermission('banner.create'))}>{saving ? 'Saving…' : 'Save draft'}</button>
      <button className="button secondary" type="button" onClick={() => { setEditing(null); setFormOpen(false); }}>Cancel</button>
    </form></FormCard>}
    <FormCard title={`Banners (${total})`}><div className="product-filters"><SearchBar value={term} onChange={setTerm} onSearch={(value) => { setQuery(value.trim()); setPage(1); }} label="Search banner text"/><select aria-label="Banner type filter" value={typeFilter} onChange={(event) => { setTypeFilter(event.target.value); setPage(1); }}><option value="">All types</option>{BANNER_TYPES.map((value) => <option key={value} value={value}>{value}</option>)}</select></div>
      {state === 'loading' ? <LoadingState /> : state === 'error' ? <ErrorState message={error} onRetry={load} /> : <><DataTable label="Banner management" columns={columns} rows={rows} rowKey={(row) => row._id} empty={<EmptyState message="No banners match this search." />} /><Pagination page={page} pages={pages} onPage={setPage} /></>}
    </FormCard>
  </main>;
}

function AnnouncementSetup() {
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [message, setMessage] = useState('');
  const [text, setText] = useState(''); const [backgroundColor, setBackgroundColor] = useState('#111827'); const [textColor, setTextColor] = useState('#ffffff'); const [editing, setEditing] = useState(null); const [saving, setSaving] = useState(false); const [query, setQuery] = useState(''); const [term, setTerm] = useState('');
  const load = useCallback(async () => { setLoading(true); setError(''); try { const response = await api.get('/admin/content/announcements'); setRows(response.data.data || []); } catch (err) { setError(errorText(err)); } finally { setLoading(false); } }, []);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);
  const visible = useMemo(() => rows.filter((row) => !query || row.text?.toLowerCase().includes(query.toLowerCase())), [rows, query]);
  const reset = () => { setEditing(null); setText(''); setBackgroundColor('#111827'); setTextColor('#ffffff'); };
  const edit = (row) => { setEditing(row); setText(row.text || ''); setBackgroundColor(row.backgroundColor || '#111827'); setTextColor(row.textColor || '#ffffff'); setMessage(''); };
  const save = async (event) => { event.preventDefault(); setSaving(true); setMessage(''); try { if (editing) await api.put(`/admin/content/announcements/${editing._id}`, { text, backgroundColor, textColor, version: editing.__v }); else await api.post('/admin/content/announcements', { text, backgroundColor, textColor, status: 'inactive' }); setMessage('Announcement saved.'); reset(); await load(); } catch (err) { setMessage(errorText(err)); } finally { setSaving(false); } };
  const setStatus = async (row) => { try { await api.put(`/admin/content/announcements/${row._id}`, { status: row.status === 'active' ? 'inactive' : 'active', version: row.__v }); setMessage('Announcement status updated.'); await load(); } catch (err) { setMessage(errorText(err)); } };
  const columns = [{ key: 'text', label: 'Announcement', render: (row) => <span>{row.text}</span> }, { key: 'color', label: 'Colors', render: (row) => <span style={{ color: row.textColor || '#111827', backgroundColor: row.backgroundColor || '#ffffff', padding: '.3rem .5rem' }}>Preview</span> }, { key: 'status', label: 'Status' }, { key: 'actions', label: 'Actions', render: (row) => <span className="product-actions"><button type="button" className="button secondary" disabled={!hasPermission('promotion.announcement')} onClick={() => edit(row)}>Edit</button><button type="button" className="button secondary" disabled={!hasPermission('promotion.announcement')} onClick={() => setStatus(row)}>{row.status === 'active' ? 'Deactivate' : 'Activate'}</button></span> }];
  return <main className="admin-page"><PageHeader title="Announcement Setup" subtitle="One announcement is active at a time. Text is escaped by the API before storage." />{message && <p role="status">{message}</p>}
    <FormCard title={editing ? 'Edit Announcement' : 'Create Announcement'}><form className="content-form" onSubmit={save}><label>Announcement text<input required maxLength={200} value={text} onChange={(event) => setText(event.target.value)} /></label><label>Background color<input type="color" value={backgroundColor} onChange={(event) => setBackgroundColor(event.target.value)} /></label><label>Text color<input type="color" value={textColor} onChange={(event) => setTextColor(event.target.value)} /></label><button className="button" disabled={saving || !hasPermission('promotion.announcement')}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Save inactive announcement'}</button>{editing && <button className="button secondary" type="button" onClick={reset}>Cancel</button>}</form></FormCard>
    <FormCard title={`Announcements (${visible.length})`}><SearchBar value={term} onChange={setTerm} onSearch={(value) => setQuery(value.trim())} label="Search announcements" />{loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={load} /> : <DataTable label="Announcements" columns={columns} rows={visible} rowKey={(row) => row._id} empty={<EmptyState message="No announcements match this search." />} />}</FormCard>
  </main>;
}

export function ContentManagementPage() {
  const announcementMode = useLocation().pathname.includes('announcement');
  return announcementMode ? <AnnouncementSetup /> : <BannerSetup />;
}
