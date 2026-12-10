import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../auth/auth-context.js';
import { DataTable, EmptyState, ErrorState, FormCard, LoadingState, PageHeader, Pagination, SearchBar } from '../components/AdminComponents.jsx';

const LIMIT = 25;
const errorMessage = (error) => error?.response?.data?.error?.message || error?.message || 'Unable to load enquiries.';
const label = (value) => ({ new: 'New', in_progress: 'In progress', resolved: 'Resolved' }[value] || value);

export function EnquiryManagementPage() {
  const productMode = useLocation().pathname.includes('product-enquiry');
  const type = productMode ? 'product' : 'general';
  const title = 'Enquiry';
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState([]); const [page, setPage] = useState(1); const [pages, setPages] = useState(0);
  const [statusFilter, setStatusFilter] = useState(''); const [term, setTerm] = useState(''); const [query, setQuery] = useState('');
  const [state, setState] = useState('loading'); const [error, setError] = useState(''); const [feedback, setFeedback] = useState('');
  const load = useCallback(async () => { setState('loading'); setError(''); try { const response = await api.get(`/admin/enquiries/${type}`, { params: { page, limit: LIMIT, q: query || undefined, status: statusFilter || undefined } }); setRows(response.data.data || []); setPages(response.data.pagination?.pages || 0); setState('ready'); } catch (e) { setError(errorMessage(e)); setState('error'); } }, [type, page, query, statusFilter]);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);
  const updateStatus = async (row, status) => { setFeedback(''); try { await api.patch(`/admin/enquiries/${type}/${row._id}/status`, { status, version: row.__v }); setFeedback('Enquiry status saved.'); await load(); } catch (e) { setFeedback(errorMessage(e)); } };
  const columns = [
    { key: 'createdAt', label: 'Received', render: (row) => row.createdAt ? new Date(row.createdAt).toLocaleString() : '—' },
    { key: 'customer', label: 'Customer', render: (row) => <><strong>{row.name}</strong><br />{row.email || row.phone || row.mobile || '—'}</> },
    ...(productMode ? [{ key: 'product', label: 'Product', render: (row) => row.productSnapshot?.sku || row.productSnapshot?.name || 'Product unavailable' }] : []),
    { key: 'message', label: 'Message', render: (row) => <span className="enquiry-message">{row.message || '—'}</span> },
    { key: 'status', label: 'Status', render: (row) => label(row.status) },
    { key: 'action', label: 'Update status', render: (row) => <select aria-label={`Status for ${row.name}`} value={row.status} disabled={!hasPermission('enquiry.resolve')} onChange={(event) => updateStatus(row, event.target.value)}><option value="new">New</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select> },
  ];
  return <main className="admin-page"><PageHeader title={title} subtitle="Review submitted customer messages and track follow-up status." />{feedback && <p role="status">{feedback}</p>}
    <FormCard title={`${title} (${state === 'ready' ? rows.length : '…'})`}><div className="product-filters"><SearchBar value={term} onChange={setTerm} onSearch={(value) => { setQuery(value.trim()); setPage(1); }} label={`Search ${type} enquiries`} /><label>Status<select aria-label="Filter enquiries by status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}><option value="">All statuses</option><option value="new">New</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></label></div>
      {state === 'loading' ? <LoadingState /> : state === 'error' ? <ErrorState message={error} onRetry={load} /> : <><DataTable label={title} columns={columns} rows={rows} rowKey={(row) => row._id} empty={<EmptyState message="No enquiries match these filters." />} /><Pagination page={page} pages={pages} onPage={setPage} /></>}
    </FormCard>
  </main>;
}
