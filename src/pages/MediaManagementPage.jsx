import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import { useAuth } from '../auth/auth-context.js';
import { ErrorState, PageHeader, SearchBar } from '../components/AdminComponents.jsx';

const PAGE_SIZE = 24;
const MAX_BYTES = 10 * 1024 * 1024;
const imageSrc = (id, variant = 'm') => `${api.defaults.baseURL}/assets/${id}/${variant}`;
const videoSrc = (id) => `${api.defaults.baseURL}/assets/${id}`;
const isVideo = (asset) => (asset.mimeType || asset.contentType || '').startsWith('video/')
  || asset.assetType === 'video'
  || /\.(mp4|webm|mov)$/i.test(asset.originalFilename || asset.filename || '');

export function MediaManagementPage() {
  const { hasPermission } = useAuth();
  const canUpload = hasPermission('asset.upload');
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [assetType, setAssetType] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const posterFor = (asset) => {
    if (!isVideo(asset)) return undefined;
    const filename = asset.originalFilename || asset.filename || '';
    const basename = filename.replace(/\.[^.]+$/, '').toLowerCase();
    const poster = items.find((candidate) => {
      const candidateName = (candidate.originalFilename || candidate.filename || '').toLowerCase();
      return ['.jpg', '.jpeg', '.png', '.webp'].some((extension) => candidateName === `${basename}${extension}`);
    });
    return poster ? imageSrc(poster._id, 's') : undefined;
  };

  const load = useCallback(async () => {
    setState('loading'); setError('');
    try {
      const response = await api.get('/assets/admin/list', { params: { q, assetType: assetType || undefined, page, limit: PAGE_SIZE } });
      setItems(response.data?.data || []); setPages(response.data?.pagination?.pages || 0); setState('ready');
    } catch (err) { setError(err.message || 'Media could not be loaded.'); setState('error'); }
  }, [q, assetType, page]);

  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer); }, [load]);

  async function upload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_BYTES) { setError('Choose an image no larger than 10 MB.'); return; }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Choose a JPEG, PNG, or WebP image.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      await api.post('/assets/admin/upload', file, { headers: {
        'Content-Type': 'application/octet-stream',
        'X-Asset-Type': assetType || 'other',
        'X-Asset-Filename': encodeURIComponent(file.name),
      } });
      setNotice('Image uploaded.'); await load();
    } catch (err) { setError(err.message || 'Image upload failed.'); }
    finally { setBusy(false); }
  }

  return <main className="category-management-page media-management-page">
    <PageHeader title="Media Library" subtitle="Browse shared image and video assets." />
    <div className="media-toolbar">
      <SearchBar value={search} onChange={setSearch} onSearch={(value) => { setPage(1); setQ(value.trim()); }} label="Search media" />
      <button type="button" className="button secondary" onClick={() => { setSearch(''); setQ(''); setPage(1); }}>Reset</button>
      <label>Type <select value={assetType} onChange={(event) => { setAssetType(event.target.value); setPage(1); }}>
        <option value="">All types</option><option value="product_image">Product images</option><option value="product_thumbnail">Product thumbnails</option><option value="banner">Banners</option><option value="other">Other</option>
      </select></label>
      {canUpload && <label className="button">{busy ? 'Uploading…' : 'Upload image'}<input aria-label="Upload image" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={upload} hidden /></label>}
    </div>
    {notice && <p role="status">{notice}</p>}
    {error && <ErrorState message={error} onRetry={load} />}
    {state === 'loading' && <p role="status">Loading media…</p>}
    {state === 'ready' && !items.length && <p>No media found.</p>}
    {state === 'ready' && items.length > 0 && <div className="media-grid">
      {items.map((asset) => <article className="media-card" key={asset._id}>
        {isVideo(asset)
          ? <video src={videoSrc(asset._id)} poster={posterFor(asset)} aria-label={asset.originalFilename || 'Video preview'} controls preload="metadata" playsInline />
          : <img src={imageSrc(asset._id, 's')} alt={asset.alt || asset.originalFilename || 'Media preview'} loading="lazy" />}
        <strong>{asset.originalFilename || asset.filename}</strong>
        <span>{asset.assetType} · {asset.width || '?'} × {asset.height || '?'} · {Math.ceil(asset.size / 1024)} KB</span>
        <span>{asset.usage?.length ? `${asset.usage.length} linked use${asset.usage.length === 1 ? '' : 's'}` : 'Not linked'}</span>
      </article>)}
    </div>}
    {pages > 1 && <nav aria-label="Media pages" className="media-pagination">
      <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button type="button" disabled={page >= pages} onClick={() => setPage((current) => current + 1)}>Next</button>
    </nav>}
  </main>;
}
