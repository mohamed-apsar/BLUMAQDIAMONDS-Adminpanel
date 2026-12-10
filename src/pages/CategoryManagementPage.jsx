import { useCallback, useEffect, useState } from 'react';
import { ImagePlus, Pencil, Trash2 } from 'lucide-react';
import api from '../api/client.js';
import { useAuth } from '../auth/auth-context.js';
import {
  ConfirmationDialog,
  DataTable,
  EmptyState,
  ErrorState,
  FormCard,
  LoadingState,
  PageHeader,
  Pagination,
  SearchBar,
  StatusToggle,
} from '../components/AdminComponents.jsx';

const PAGE_SIZE = 20;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;

function CategorySetupIcon() {
  return <svg viewBox="0 0 28 28" focusable="false">
    <rect x="1" y="1" width="11" height="11" rx="2" fill="#edc94b" />
    <rect x="16" y="1" width="11" height="11" rx="2" fill="#e46d57" />
    <rect x="1" y="16" width="11" height="11" rx="2" fill="#7ac7a3" />
    <rect x="16" y="16" width="11" height="11" rx="2" fill="#f2a653" />
  </svg>;
}

function assetId(asset) {
  return typeof asset === 'string' ? asset : asset?._id;
}

function imageUrl(asset) {
  const id = assetId(asset);
  return id ? `${api.defaults.baseURL}/assets/${id}/s` : '';
}

function errorMessage(error) {
  if (error?.code === 'CATEGORY_NAME_CONFLICT') return 'A category with this name already exists.';
  if (error?.code === 'CATEGORY_IN_USE') return 'This category still has non-archived products. Reassign or archive those products before deleting the category.';
  if (error?.code === 'INVALID_IMAGE_RATIO') return 'Choose a square 1:1 image.';
  if (error?.code === 'IMAGE_SIZE' || error?.status === 413) return 'Choose an image no larger than 5 MB.';
  if (error?.code === 'INVALID_IMAGE') return 'The image is corrupt, too large, or unsupported.';
  if (error?.code === 'UNSUPPORTED_MEDIA') return 'Choose a JPEG, PNG, or WebP image.';
  if (error?.code === 'VERSION_CONFLICT') return 'This category changed while you were editing. Reload it and try again.';
  return error?.message || 'The request could not be completed.';
}

async function validateImage(file) {
  if (!file) return 'Choose a category logo image.';
  if (file.size > MAX_IMAGE_BYTES) return 'Choose an image no larger than 5 MB.';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Choose a JPEG, PNG, or WebP image.';
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    if (bitmap.width !== bitmap.height) return 'Choose a square 1:1 image.';
    if (bitmap.width * bitmap.height > MAX_IMAGE_PIXELS) return 'Image dimensions must not exceed 40 megapixels.';
  } catch {
    return 'The selected image could not be decoded.';
  } finally {
    bitmap?.close();
  }
  return '';
}

function CategoryLogo({ asset, preview, name, large = false }) {
  const src = preview || imageUrl(asset);
  return <div className={`category-logo-preview${large ? ' large' : ''}`}>
    {src ? <img src={src} alt={name ? `${name} category logo preview` : 'Category logo preview'} /> : <ImagePlus aria-hidden="true" />}
  </div>;
}

export function CategoryManagementPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('category.create');
  const canUpdate = hasPermission('category.update');
  const canDelete = hasPermission('category.delete');
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 0 });
  const [listState, setListState] = useState('loading');
  const [listError, setListError] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [name, setName] = useState('');
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [preview, setPreview] = useState('');
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyToggle, setBusyToggle] = useState('');
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiveError, setArchiveError] = useState('');
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    if (!file) {
      const timer = window.setTimeout(() => setPreview(''), 0);
      return () => window.clearTimeout(timer);
    }
    const reader = new FileReader();
    reader.onload = () => setPreview(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => setPreview('');
    reader.readAsDataURL(file);
    return () => reader.abort();
  }, [file]);

  const loadCategories = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setListState('loading');
    setListError('');
    try {
      const response = await api.get('/categories/admin/list', {
        params: { q: query, page, limit: PAGE_SIZE },
      });
      setRows(response.data?.data || []);
      setPagination(response.data?.pagination || { total: 0, page: 1, pages: 0 });
      setListState('ready');
    } catch (error) {
      setListError(errorMessage(error));
      setListState('error');
    }
  }, [page, query]);

  useEffect(() => {
    const timer = window.setTimeout(() => loadCategories(), 0);
    return () => window.clearTimeout(timer);
  }, [loadCategories]);

  const resetForm = () => {
    setName('');
    setFile(null);
    setFileError('');
    setFormError('');
    setEditing(null);
    setFeedback('');
  };

  const chooseFile = async (event) => {
    const selected = event.target.files?.[0] || null;
    event.target.value = '';
    setFileError('');
    setFormError('');
    if (!selected) return;
    const issue = await validateImage(selected);
    if (issue) {
      setFile(null);
      setFileError(issue);
      return;
    }
    setFile(selected);
  };

  const beginEdit = async (row) => {
    setFormError('');
    setFeedback('');
    setFile(null);
    try {
      const response = await api.get(`/categories/admin/${row._id}`);
      const category = response.data.data;
      setEditing(category);
      setName(category.name);
      document.getElementById('category-name')?.focus();
    } catch (error) {
      setFormError(errorMessage(error));
    }
  };

  const submitForm = async (event) => {
    event.preventDefault();
    setFormError('');
    setFeedback('');
    const normalizedName = name.trim().replace(/\s+/g, ' ');
    if (!normalizedName || normalizedName.length > 100) {
      setFormError('Enter a category name between 1 and 100 characters.');
      return;
    }
    if (!editing && !file) {
      setFileError('Choose a category logo image.');
      return;
    }
    if (file) {
      const issue = await validateImage(file);
      if (issue) { setFileError(issue); return; }
    }
    setSaving(true);
    try {
      if (editing && file) {
        await api.put(`/categories/${editing._id}/edit-with-logo`, file, {
          headers: {
            'Content-Type': 'application/octet-stream',
            'X-Category-Name': encodeURIComponent(normalizedName),
            'X-Category-Version': String(editing.__v),
          },
        });
      } else if (editing) {
        await api.put(`/categories/${editing._id}`, { name: normalizedName, version: editing.__v });
      } else {
        await api.post('/categories/admin/create-with-logo', file, {
          headers: {
            'Content-Type': 'application/octet-stream',
            'X-Category-Name': encodeURIComponent(normalizedName),
          },
        });
      }
      resetForm();
      setFeedback(editing ? 'Category updated successfully.' : 'Category created successfully.');
      setPage(1);
      if (page === 1) await loadCategories({ quiet: true });
      else setQuery((current) => current);
    } catch (error) {
      setFormError(errorMessage(error));
      if (error?.code === 'VERSION_CONFLICT') await loadCategories({ quiet: true });
    } finally {
      setSaving(false);
    }
  };

  const toggleHome = async (category, checked) => {
    const key = String(category._id);
    const prior = category.showOnHome;
    setBusyToggle(key);
    setRows((current) => current.map((row) => row._id === category._id ? { ...row, showOnHome: checked } : row));
    try {
      await api.put(`/categories/${category._id}`, { showOnHome: checked, version: category.__v });
      await loadCategories({ quiet: true });
    } catch (error) {
      setRows((current) => current.map((row) => row._id === category._id ? { ...row, showOnHome: prior } : row));
      setListError(errorMessage(error));
      if (error?.code === 'VERSION_CONFLICT') await loadCategories({ quiet: true });
    } finally {
      setBusyToggle('');
    }
  };

  const confirmArchive = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    setArchiveError('');
    try {
      await api.delete(`/categories/${archiveTarget._id}`);
      setArchiveTarget(null);
      await loadCategories({ quiet: true });
    } catch (error) {
      setArchiveError(errorMessage(error));
    } finally {
      setArchiving(false);
    }
  };

  const columns = [
    { key: 'number', label: 'SL', render: (row) => row.sl },
    { key: 'image', label: 'Category Image', render: (row) => <CategoryLogo asset={row.thumbImage} name={row.name} /> },
    { key: 'name', label: 'Name' },
    { key: 'home', label: 'Home Category Status', render: (row) => canUpdate
      ? <StatusToggle checked={Boolean(row.showOnHome)} disabled={busyToggle === String(row._id)}
          label={`Show ${row.name} on home page`} onChange={(value) => toggleHome(row, value)} />
      : <span>{row.showOnHome ? 'Shown' : 'Hidden'}</span> },
    { key: 'action', label: 'Action', render: (row) => <div className="category-actions">
      {canUpdate && <button type="button" className="icon-button category-action" aria-label={`Edit ${row.name}`} onClick={() => beginEdit(row)}><Pencil size={18} /></button>}
      {canDelete && <button type="button" className="icon-button category-action danger" aria-label={`Delete ${row.name}`} onClick={() => { setArchiveTarget(row); setArchiveError(''); }}><Trash2 size={18} /></button>}
    </div> },
  ];

  const onPage = (next) => { setPage(next); };

  return <>
    <PageHeader title="Category Setup" icon={CategorySetupIcon} />
    {!canCreate && !canUpdate && <p className="category-notice" role="status">You can view categories, but your role cannot create or edit them.</p>}
    <FormCard className="category-form-card">
      <div className="category-language-tab" aria-label="Language"><span>English (EN)</span></div>
      {(canCreate || (canUpdate && editing)) && <form className="category-form" onSubmit={submitForm} noValidate>
        <label className="category-field" htmlFor="category-name">Category Name* (EN)
          <input id="category-name" name="categoryName" value={name} maxLength={100} required
            placeholder="New Category" onChange={(event) => setName(event.target.value)} disabled={saving} />
        </label>
        <div className="category-field">
          <span>Category Logo* (Ratio 1:1)</span>
          <div className="category-image-control">
            <div className="category-file-controls">
              <div className="category-file-picker">
                <span>{file?.name || (editing?.thumbImage ? 'Current image' : 'Choose File')}</span>
                <label className="category-browse-button">Browse
                <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose category logo image"
                  onChange={chooseFile} disabled={saving} />
                </label>
              </div>
              <small>JPEG, PNG, or WebP · square 1:1 · up to 5 MB</small>
            </div>
            <CategoryLogo asset={editing?.thumbImage} preview={preview} name={name} large />
          </div>
          {fileError && <p className="category-error" role="alert">{fileError}</p>}
        </div>
        {formError && <p className="category-error" role="alert">{formError}</p>}
        <div className="category-form-actions">
          <button type="button" className="button secondary" disabled={saving} onClick={resetForm}>Reset</button>
          <button type="submit" className="button" disabled={saving}>{saving ? 'Saving…' : 'Submit'}</button>
        </div>
      </form>}
      {feedback && <p className="category-success" role="status">{feedback}</p>}
    </FormCard>

    <FormCard title={`Category List (${pagination.total})`}>
      <div className="category-list-tools">
        <SearchBar value={search} label="Search here" onChange={setSearch} onSearch={(value) => { setPage(1); setQuery(value.trim()); }} />
        <button type="button" className="button secondary" onClick={() => { setSearch(''); setQuery(''); setPage(1); }}>Reset</button>
      </div>
      {listState === 'loading' && <LoadingState message="Loading categories…" />}
      {listState === 'error' && <ErrorState message={listError || 'Unable to load categories.'} onRetry={() => loadCategories()} />}
      {listState === 'ready' && <>
        {listError && <p className="category-error" role="alert">{listError}</p>}
        <DataTable label="Category list" columns={columns}
          rows={rows.map((row, index) => ({ ...row, sl: ((pagination.page - 1) * PAGE_SIZE) + index + 1 }))}
          rowKey={(row) => row._id} empty={<EmptyState message="No categories found." />} />
        {pagination.pages > 1 && <Pagination page={pagination.page} pages={pagination.pages} onPage={onPage} />}
      </>}
    </FormCard>
    <ConfirmationDialog open={Boolean(archiveTarget)} title="Archive category?"
      onCancel={() => { if (!archiving) { setArchiveTarget(null); setArchiveError(''); } }} onConfirm={confirmArchive}>
      <p>{archiveTarget ? `“${archiveTarget.name}” will be removed from category listings. Product records and images will be preserved.` : ''}</p>
      <p>Categories with non-archived products cannot be archived.</p>
      {archiveError && <p className="category-error" role="alert">{archiveError}</p>}
      {archiving && <p role="status">Archiving category…</p>}
    </ConfirmationDialog>
  </>;
}
