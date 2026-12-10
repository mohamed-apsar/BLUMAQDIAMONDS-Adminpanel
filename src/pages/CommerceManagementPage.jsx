import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../auth/auth-context.js';
import { DataTable, EmptyState, ErrorState, FormCard, LoadingState, PageHeader, Pagination, SearchBar } from '../components/AdminComponents.jsx';

const STATUSES = ['pending', 'confirmed', 'processing', 'out_for_delivery', 'delivered', 'cancelled', 'returned'];
const TRANSITION_MAP = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered'],
  delivered: ['returned'],
};
const errorText = (error) => error?.response?.data?.error?.message || error?.message || 'The request could not be completed.';

function OrderDetail({ detail, onClose, onUpdated }) {
  const { hasPermission } = useAuth();
  const [statusTarget, setStatusTarget] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [carrier, setCarrier] = useState(detail.shipment?.carrier || '');
  const [trackingNo, setTrackingNo] = useState(detail.shipment?.trackingNo || '');
  const [trackingUrl, setTrackingUrl] = useState(detail.shipment?.trackingUrl || '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const allowedTransitions = TRANSITION_MAP[detail.status] || [];

  const updateStatus = async (event) => {
    event.preventDefault();
    if (!statusTarget) return;
    setBusy(true); setMessage('');
    try {
      await api.put(`/admin/commerce/orders/${detail._id}/status`, { status: statusTarget, note: statusNote.trim() || undefined, __v: detail.__v });
      setMessage(`Status updated to ${statusTarget}.`);
      setStatusTarget(''); setStatusNote('');
      onUpdated();
    } catch (error) { setMessage(errorText(error)); }
    finally { setBusy(false); }
  };

  const updateShipment = async (event) => {
    event.preventDefault();
    setBusy(true); setMessage('');
    try {
      await api.put(`/admin/commerce/orders/${detail._id}/shipment`, { carrier: carrier.trim(), trackingNo: trackingNo.trim(), trackingUrl: trackingUrl.trim() || undefined, __v: detail.__v });
      setMessage('Shipping details saved.');
      onUpdated();
    } catch (error) { setMessage(errorText(error)); }
    finally { setBusy(false); }
  };

  return <dialog open className="commerce-detail">
    <button className="button secondary" onClick={onClose}>Close</button>
    <h2>Order {detail.orderNo}</h2>
    {message && <p role="status">{message}</p>}
    <p><strong>Status:</strong> {detail.status} · <strong>Payment:</strong> {detail.paymentStatus} · <strong>Currency:</strong> {detail.currency}</p>

    <h3>Items</h3>
    {(detail.items || []).map((item, i) => <p key={i}>{item.name} · SKU {item.sku} · qty {item.qty} · line ₹{((item.lineTotalPaise || 0) / 100).toFixed(2)}{item.purity ? ` · ${item.purity}` : ''}{item.size ? ` · size ${item.size}` : ''}</p>)}

    <h3>Totals</h3>
    <p>Grand total: ₹{((detail.totals?.grandTotal || 0) / 100).toFixed(2)}</p>
    {detail.coupon?.code && <p>Coupon: {detail.coupon.code} · discount ₹{((detail.coupon.discountPaise || 0) / 100).toFixed(2)}</p>}

    <h3>Shipping address</h3>
    <p>{[detail.shippingAddress?.name, detail.shippingAddress?.line1, detail.shippingAddress?.city, detail.shippingAddress?.state, detail.shippingAddress?.pincode].filter(Boolean).join(', ') || '—'}</p>
    {detail.shippingAddress?.phone && <p>Phone: {detail.shippingAddress.phone}</p>}

    <h3>Customer</h3>
    <p>{detail.customerSnapshot?.name || '—'} · {detail.customerSnapshot?.email || '—'} · {detail.customerSnapshot?.phone || '—'}</p>

    {detail.giftMessage?.to && <><h3>Gift message</h3><p>To: {detail.giftMessage.to} · From: {detail.giftMessage.from || '—'}<br />{detail.giftMessage.message}</p></>}

    <h3>Status history</h3>
    {(detail.statusHistory || []).length ? <div className="table-scroll"><table className="admin-table"><thead><tr><th>Status</th><th>Date</th><th>Note</th></tr></thead><tbody>{detail.statusHistory.map((entry, i) => <tr key={i}><td>{entry.status}</td><td>{new Date(entry.at).toLocaleString()}</td><td>{entry.note || '—'}</td></tr>)}</tbody></table></div> : <p>No status history.</p>}

    {hasPermission('order.update_status') && allowedTransitions.length > 0 && <FormCard title="Update status">
      <form className="content-form" onSubmit={updateStatus}>
        <label>New status<select required value={statusTarget} onChange={(e) => setStatusTarget(e.target.value)}>
          <option value="">Select status</option>
          {allowedTransitions.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </select></label>
        <label>Note (optional)<input maxLength={500} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} /></label>
        <button className="button" disabled={busy || !statusTarget}>{busy ? 'Saving…' : 'Update status'}</button>
      </form>
    </FormCard>}

    {hasPermission('order.update_shipment') && <FormCard title="Shipping information">
      <form className="content-form" onSubmit={updateShipment}>
        <label>Carrier<input maxLength={120} value={carrier} onChange={(e) => setCarrier(e.target.value)} /></label>
        <label>Tracking number<input maxLength={120} value={trackingNo} onChange={(e) => setTrackingNo(e.target.value)} /></label>
        <label>Tracking URL<input type="url" maxLength={500} value={trackingUrl} onChange={(e) => setTrackingUrl(e.target.value)} /></label>
        <button className="button" disabled={busy}>{busy ? 'Saving…' : 'Save shipping details'}</button>
      </form>
    </FormCard>}

    {detail.shipment?.carrier && <><h3>Current shipping</h3><p>Carrier: {detail.shipment.carrier}{detail.shipment.trackingNo ? ` · Tracking: ${detail.shipment.trackingNo}` : ''}{detail.shipment.shippedAt ? ` · Shipped: ${new Date(detail.shipment.shippedAt).toLocaleDateString()}` : ''}{detail.shipment.deliveredAt ? ` · Delivered: ${new Date(detail.shipment.deliveredAt).toLocaleDateString()}` : ''}</p>{detail.shipment.trackingUrl && <p><a href={detail.shipment.trackingUrl} target="_blank" rel="noopener noreferrer">Track shipment</a></p>}</>}

    {detail.invoice?.number && <><h3>Invoice</h3><p>Invoice #{detail.invoice.number}{detail.invoice.issuedAt ? ` · Issued: ${new Date(detail.invoice.issuedAt).toLocaleDateString()}` : ''}</p></>}
  </dialog>;
}

function CustomerDetail({ detail, onClose }) {
  return <dialog open className="commerce-detail">
    <button className="button secondary" onClick={onClose}>Close</button>
    <h2>{detail.name || 'Customer'}</h2>
    <p>{detail.email} · {detail.phone || 'No phone'} · Status: {detail.status}</p>
    <h3>Addresses</h3>
    {(detail.addresses || []).length ? detail.addresses.map((a, i) => <p key={i}>{a.isDefault ? '★ ' : ''}{[a.name, a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(', ')}{a.phone ? ` · ${a.phone}` : ''}</p>) : <p>No saved addresses.</p>}
    <p>Registered: {new Date(detail.createdAt).toLocaleDateString()}</p>
  </dialog>;
}

export function CommerceManagementPage() {
  const location = useLocation();
  const customers = location.pathname.startsWith('/admin/customer/');
  const resource = customers ? 'customers' : 'orders';
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailError, setDetailError] = useState('');
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setState('loading'); setError('');
    try {
      const response = await api.get(`/admin/commerce/${resource}`, { params: { page, limit: 25, q: query || undefined, status: status || undefined } });
      setRows(response.data.data || []); setTotal(response.data.pagination?.total || 0); setPages(response.data.pagination?.pages || 0); setState('ready');
    } catch (e) { setError(e.message); setState('error'); }
  }, [page, query, resource, status]);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);

  const open = async (row) => {
    setDetail(null); setDetailError(''); setSelected(row);
    try { const r = await api.get(`/admin/commerce/${resource}/${row._id}`); setDetail(r.data.data); }
    catch (e) { setDetailError(e?.response?.data?.error?.message || e.message || 'Unable to load record details.'); }
  };
  const refresh = async () => { if (selected) await open(selected); await load(); };

  const columns = customers
    ? [
      { key: 'name', label: 'Customer', render: (r) => <button type="button" className="link-button" onClick={() => open(r)}>{r.name || 'Unnamed'}</button> },
      { key: 'email', label: 'Email', render: (r) => r.email || '—' },
      { key: 'phone', label: 'Phone', render: (r) => r.phone || '—' },
      { key: 'status', label: 'Status', render: (r) => r.status },
      { key: 'createdAt', label: 'Joined', render: (r) => new Date(r.createdAt).toLocaleDateString() },
    ]
    : [
      { key: 'order', label: 'Order', render: (r) => <button type="button" className="link-button" onClick={() => open(r)}>{r.orderNo}</button> },
      { key: 'customer', label: 'Customer', render: (r) => r.customerSnapshot?.name || '—' },
      { key: 'status', label: 'Order Status', render: (r) => r.status?.replace(/_/g, ' ') },
      { key: 'paymentStatus', label: 'Payment', render: (r) => r.paymentStatus },
      { key: 'total', label: 'Total', render: (r) => r.totals?.grandTotal != null ? `₹${(r.totals.grandTotal / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—' },
      { key: 'createdAt', label: 'Created', render: (r) => new Date(r.createdAt).toLocaleString() },
    ];

  return <main className="admin-page">
    {detailError && <ErrorState message={detailError} onRetry={() => selected && open(selected)} />}
    <PageHeader title={customers ? 'Customer List' : 'All Orders'} subtitle={`${total} records`} />
    <FormCard>
      <div className="product-filters">
        <SearchBar value={term} onChange={setTerm} onSearch={(q) => { setQuery(q.trim()); setPage(1); }} label={customers ? 'Name, email or phone' : 'Order number or customer'} />
        {!customers && <select aria-label="Order status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {STATUSES.map((v) => <option key={v} value={v}>{v.replace(/_/g, ' ')}</option>)}
        </select>}
      </div>
      {state === 'loading' ? <LoadingState /> : state === 'error' ? <ErrorState message={error} onRetry={load} /> : <>
        <DataTable label={customers ? 'Customers' : 'Orders'} columns={columns} rows={rows} rowKey={(r) => r._id} empty={<EmptyState message="No records found." />} />
        <Pagination page={page} pages={pages} onPage={setPage} />
      </>}
    </FormCard>
    {detail && (customers
      ? <CustomerDetail detail={detail} onClose={() => setDetail(null)} />
      : <OrderDetail detail={detail} onClose={() => setDetail(null)} onUpdated={refresh} />
    )}
  </main>;
}
