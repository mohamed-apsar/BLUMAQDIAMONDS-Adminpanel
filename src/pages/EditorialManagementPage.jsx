import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../auth/auth-context.js';
import { DataTable, EmptyState, ErrorState, FormCard, LoadingState, PageHeader, Pagination, SearchBar, TabNavigation } from '../components/AdminComponents.jsx';
import { pageTabs } from '../routes/catalog.js';

const PAGE_LIMIT = 20;
const POLICY_TITLES = {
  'terms-condition': 'Terms & Conditions',
  'privacy-policy': 'Privacy Policy',
  'shipping-and-return': 'Shipping and Return',
  'csr-policy': 'CSR Policy',
};
const messageOf = (error) => error?.response?.data?.error?.message || error?.message || 'The request could not be completed.';

export function EditorialManagementPage() {
  const location = useLocation();
  const { hasPermission } = useAuth();
  const path = location.pathname;
  if (path.includes('/business-settings/')) return <PolicyEditor path={path} hasPermission={hasPermission} />;
  if (path.includes('blog_category')) return <BlogCategoryManager hasPermission={hasPermission} />;
  return <BlogManager hasPermission={hasPermission} />;
}

function BlogCategoryManager({ hasPermission }) {
  const [rows, setRows] = useState([]); const [page, setPage] = useState(1); const [pages, setPages] = useState(0);
  const [term, setTerm] = useState(''); const [query, setQuery] = useState(''); const [state, setState] = useState('loading');
  const [error, setError] = useState(''); const [feedback, setFeedback] = useState(''); const [name, setName] = useState(''); const [editing, setEditing] = useState(null); const [saving, setSaving] = useState(false);
  const load = useCallback(async () => { setState('loading'); setError(''); try { const r = await api.get('/admin/editorial/blog-categories', { params: { page, limit: PAGE_LIMIT, q: query || undefined } }); setRows(r.data.data || []); setPages(r.data.pagination?.pages || 0); setState('ready'); } catch (e) { setError(messageOf(e)); setState('error'); } }, [page, query]);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);
  const submit = async (event) => { event.preventDefault(); setSaving(true); setFeedback(''); try { if (editing) await api.put(`/admin/editorial/blog-categories/${editing._id}`, { name: name.trim(), version: editing.__v }); else await api.post('/admin/editorial/blog-categories', { name: name.trim() }); setName(''); setEditing(null); setFeedback('Blog category saved.'); await load(); } catch (e) { setFeedback(messageOf(e)); } finally { setSaving(false); } };
  const columns = [{ key: 'name', label: 'Category' }, { key: 'slug', label: 'Slug' }, { key: 'status', label: 'State', render: (r) => r.published ? 'Published (read-only)' : r.archivedAt ? 'Archived' : 'Draft' }, { key: 'action', label: 'Action', render: (r) => <button className="button secondary" type="button" disabled={r.published || r.archivedAt || !hasPermission('blog.update')} onClick={() => { setEditing(r); setName(r.name); }}>Edit draft</button> }];
  return <main className="admin-page"><PageHeader title="Blog Category" subtitle="Manage draft blog categories. Published content is read-only." />{feedback && <p role="status">{feedback}</p>}
    {hasPermission('blog.create') && <FormCard title={editing ? 'Edit Category' : 'Add Category'}><form className="content-form" onSubmit={submit}><label>Category name<input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></label><button className="button" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Category'}</button>{editing && <button type="button" className="button secondary" onClick={() => { setEditing(null); setName(''); }}>Cancel</button>}</form></FormCard>}
    <FormCard title="Category List"><div className="product-filters"><SearchBar value={term} onChange={setTerm} onSearch={(v) => { setQuery(v.trim()); setPage(1); }} label="Search blog categories" /></div>{state === 'loading' ? <LoadingState /> : state === 'error' ? <ErrorState message={error} onRetry={load} /> : <><DataTable label="Blog categories" columns={columns} rows={rows} rowKey={(r) => r._id} empty={<EmptyState message="No blog categories found." />} /><Pagination page={page} pages={pages} onPage={setPage} /></>}</FormCard>
  </main>;
}

function BlogManager({ hasPermission }) {
  const [rows, setRows] = useState([]); const [categories, setCategories] = useState([]); const [page, setPage] = useState(1); const [pages, setPages] = useState(0); const [term, setTerm] = useState(''); const [query, setQuery] = useState('');
  const [state, setState] = useState('loading'); const [error, setError] = useState(''); const [feedback, setFeedback] = useState(''); const [editing, setEditing] = useState(null); const [open, setOpen] = useState(false); const [saving, setSaving] = useState(false);
  const blank = { title: '', category: '', briefDescription: '', description: '' };
  const [form, setForm] = useState(blank);
  const load = useCallback(async () => { setState('loading'); setError(''); try { const [list, cats] = await Promise.all([api.get('/admin/editorial/blogs', { params: { page, limit: PAGE_LIMIT, q: query || undefined } }), api.get('/admin/editorial/blog-categories', { params: { limit: 100 } })]); setRows(list.data.data || []); setPages(list.data.pagination?.pages || 0); setCategories((cats.data.data || []).filter((c) => !c.archivedAt)); setState('ready'); } catch (e) { setError(messageOf(e)); setState('error'); } }, [page, query]);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);
  const startCreate = () => { setEditing(null); setForm(blank); setOpen(true); setFeedback(''); };
  const startEdit = async (row) => { setFeedback(''); try { const r = await api.get(`/admin/editorial/blogs/${row._id}`); const blog = r.data.data; setEditing(blog); setForm({ title: blog.title || '', category: blog.category?._id || '', briefDescription: blog.briefDescription || '', description: (blog.description || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'") }); setOpen(true); } catch (e) { setFeedback(messageOf(e)); } };
  const save = async (event) => { event.preventDefault(); setSaving(true); setFeedback(''); const payload = { title: form.title.trim(), category: form.category || undefined, briefDescription: form.briefDescription, description: form.description };
    try { if (editing) await api.put(`/admin/editorial/blogs/${editing._id}`, { ...payload, version: editing.__v }); else await api.post('/admin/editorial/blogs', payload); setOpen(false); setEditing(null); setFeedback('Blog draft saved. Publishing is unavailable.'); await load(); } catch (e) { setFeedback(messageOf(e)); } finally { setSaving(false); } };
  const columns = [{ key: 'title', label: 'Title' }, { key: 'slug', label: 'Slug' }, { key: 'category', label: 'Category', render: (r) => r.category?.name || '—' }, { key: 'status', label: 'State', render: (r) => r.status === 'draft' ? 'Draft' : 'Published (read-only)' }, { key: 'updatedAt', label: 'Updated', render: (r) => r.updatedAt ? new Date(r.updatedAt).toLocaleDateString() : '—' }, { key: 'action', label: 'Action', render: (r) => <button type="button" className="button secondary" disabled={r.status !== 'draft' || !hasPermission('blog.update')} onClick={() => startEdit(r)}>{r.status === 'draft' ? 'Edit draft' : 'Read only'}</button> }];
  return <main className="admin-page"><PageHeader title="Blog" subtitle="Create and edit blog drafts. Publication remains unavailable."><button type="button" className="button" disabled={!hasPermission('blog.create')} onClick={startCreate}>Create Blog Draft</button></PageHeader>{feedback && <p role="status">{feedback}</p>}
    {open && <FormCard title={editing ? 'Edit Blog Draft' : 'New Blog Draft'}><form className="content-form" onSubmit={save}><label>Title<input required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label><label>Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option value="">No category</option>{categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></label><label>Brief description<textarea maxLength={500} value={form.briefDescription} onChange={(e) => setForm({ ...form, briefDescription: e.target.value })} /></label><label>Blog content<textarea rows={12} maxLength={100000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /><small>Content is stored as escaped text until a reviewed publishing workflow is available.</small></label><button className="button" disabled={saving}>{saving ? 'Saving…' : 'Save Draft'}</button><button type="button" className="button secondary" onClick={() => setOpen(false)}>Cancel</button></form></FormCard>}
    <FormCard title="Blog List"><div className="product-filters"><SearchBar value={term} onChange={setTerm} onSearch={(v) => { setQuery(v.trim()); setPage(1); }} label="Search blogs" /></div>{state === 'loading' ? <LoadingState /> : state === 'error' ? <ErrorState message={error} onRetry={load} /> : <><DataTable label="Blogs" columns={columns} rows={rows} rowKey={(r) => r._id} empty={<EmptyState message="No blogs found." />} /><Pagination page={page} pages={pages} onPage={setPage} /></>}</FormCard>
  </main>;
}

function PolicyEditor({ path, hasPermission }) {
  const type = useMemo(() => Object.keys(POLICY_TITLES).find((key) => path.endsWith(`/${key}`)), [path]);
  const [page, setPage] = useState(null); const [content, setContent] = useState(''); const [state, setState] = useState('loading'); const [error, setError] = useState(''); const [feedback, setFeedback] = useState(''); const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    setState('loading'); setError('');
    try {
      const index = await api.get('/admin/editorial/pages');
      const exists = (index.data.data || []).some((row) => row.type === type);
      if (!exists) { setPage(null); setContent(''); setState('ready'); return; }
      const response = await api.get(`/admin/editorial/pages/${type}`);
      setPage(response.data.data);
      setContent((response.data.data.contentHtml || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"));
      setState('ready');
    } catch (err) {
      setError(messageOf(err)); setState('error');
    }
  }, [type]);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);
  const save = async (event) => { event.preventDefault(); setSaving(true); setFeedback(''); try { const response = page ? await api.put(`/admin/editorial/pages/${type}`, { contentHtml: content, version: page.__v }) : await api.post('/admin/editorial/pages', { type, contentHtml: content }); setPage(response.data.data); setFeedback('Policy draft saved. Publishing and approval are unavailable.'); } catch (e) { setFeedback(messageOf(e)); } finally { setSaving(false); } };
  const readOnly = page && (page.status !== 'draft' || page.approved);
  return <main className="admin-page"><PageHeader title="Pages" subtitle="Edit draft policy text. Publishing and approval controls are unavailable." /><TabNavigation tabs={pageTabs(path)} label="Policy pages" />{feedback && <p role="status">{feedback}</p>}{state === 'loading' ? <LoadingState /> : state === 'error' ? <ErrorState message={error} onRetry={load} /> : <FormCard title={page ? `State: ${page.status}${page.approved ? ' · approved' : ''}` : 'No saved draft'}><form className="content-form" onSubmit={save}><label>Policy content<textarea aria-label={`${POLICY_TITLES[type]} content`} rows={18} maxLength={100000} disabled={readOnly || !hasPermission('page.update')} value={content} onChange={(e) => setContent(e.target.value)} /></label>{readOnly && <p>This policy is published or approved and is read-only until revisions are supported.</p>}<button className="button" disabled={saving || readOnly || !hasPermission('page.update')}>{saving ? 'Saving…' : 'Save Draft'}</button></form></FormCard>}</main>;
}
