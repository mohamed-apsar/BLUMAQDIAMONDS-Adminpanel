import { useEffect, useId, useRef } from 'react';
import { FolderX, Search } from 'lucide-react';
import { NavLink } from 'react-router-dom';

export function PageHeader({ title, subtitle, icon: Icon, children }) {
  return <header className="page-header"><div><h1>{Icon && <Icon aria-hidden="true" />}{title}</h1>
    {subtitle && <p>{subtitle}</p>}</div>{children}</header>;
}

export function StatsCard({ label, value, icon: Icon, color, compact = false, unavailableReason = 'This metric is unavailable.' }) {
  return <div className={'stats-card' + (compact ? ' stats-card-small' : '')} style={{ '--stat-color': color }}>
    {Icon && <Icon className="stat-icon" aria-hidden="true" />}
    <span>{label}</span><strong aria-label={value == null ? `Unavailable: ${unavailableReason}` : undefined} title={value == null ? unavailableReason : undefined}>{value ?? '\u2014'}</strong>
  </div>;
}

export function FormCard({ title, icon: Icon, children, actions, className = '' }) {
  return <section className={['form-card', className].filter(Boolean).join(' ')}>
    {title && <h2>{Icon && <Icon aria-hidden="true" />}{title}</h2>}
    <div className="form-card-body">{children}</div>
    {actions && <div className="form-card-actions">{actions}</div>}
  </section>;
}

export function DataTable({ label, columns, rows, rowKey, empty = <EmptyState /> }) {
  return <div className="table-scroll" tabIndex={0} role="region" aria-label={label}>
    <table className="admin-table" aria-label={label}>
      <thead><tr>{columns.map(({ key, label: column }) => <th scope="col" key={key}>{column}</th>)}</tr></thead>
      <tbody>{rows.length ? rows.map((row) => <tr key={rowKey(row)}>
        {columns.map(({ key, render }) => <td key={key}>{render ? render(row) : row[key]}</td>)}
      </tr>) : <tr><td colSpan={columns.length}>{empty}</td></tr>}</tbody>
    </table>
  </div>;
}

export function SearchBar({ value, onChange, onSearch, label = 'Search' }) {
  return <form className="search-bar" onSubmit={(event) => { event.preventDefault(); onSearch(value); }}>
    <label><Search size={17} aria-hidden="true" /><input type="search" aria-label={label}
      placeholder={label} value={value} onChange={(event) => onChange(event.target.value)} /></label>
    <button className="button" type="submit">Search</button>
  </form>;
}

export function DateRangeFilter({ start, end, onChange, onApply, onReset }) {
  return <form className="date-range" aria-label="Select Date Range"
    onSubmit={(event) => { event.preventDefault(); onApply({ start, end }); }}>
    <label>Start Date<input type="date" value={start} max={end || undefined}
      onChange={(event) => onChange({ start: event.target.value, end })} /></label>
    <label>End Date<input type="date" value={end} min={start || undefined}
      onChange={(event) => onChange({ start, end: event.target.value })} /></label>
    <button type="submit" className="button">Show Data</button>
    <button type="button" className="button secondary" onClick={onReset}>Reset</button>
  </form>;
}

export function StatusToggle({ checked, onChange, disabled, label }) {
  return <button className="status-toggle" type="button" role="switch" aria-label={label}
    aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} />;
}

export function TabNavigation({ tabs, label }) {
  return <nav className="page-tabs" aria-label={label}>{tabs.map(({ label: name, path }) =>
    path ? <NavLink key={name} to={path} end>{name}</NavLink> :
      <span key={name} aria-disabled="true">{name}</span>)}</nav>;
}

export function Pagination({ page, pages, onPage }) {
  if (pages < 2) return null;
  return <nav className="pagination" aria-label="Pagination">
    <button type="button" className="button secondary" disabled={page <= 1}
      onClick={() => onPage(page - 1)}>Previous</button>
    <span aria-live="polite">Page {page} of {pages}</span>
    <button type="button" className="button secondary" disabled={page >= pages}
      onClick={() => onPage(page + 1)}>Next</button>
  </nav>;
}

export function ConfirmationDialog({ open, title, children, onCancel, onConfirm }) {
  const dialog = useRef(null);
  const titleId = useId();
  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal();
    if (!open && dialog.current.open) dialog.current.close();
  }, [open]);

  return <dialog ref={dialog} aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); onCancel(); }}>
    <h2 id={titleId}>{title}</h2>{children}
    <div className="dialog-actions">
      <button autoFocus type="button" className="button secondary" onClick={onCancel}>Cancel</button>
      <button type="button" className="button" onClick={onConfirm}>Confirm</button>
    </div>
  </dialog>;
}

export function LoadingState({ message = 'Loading…' }) {
  return <div className="feedback-state" role="status">{message}</div>;
}

export function EmptyState({ message = 'No data to show' }) {
  return <div className="feedback-state"><FolderX aria-hidden="true" /><p>{message}</p></div>;
}

export function ErrorState({ message = 'Unable to load this page.', onRetry }) {
  return <div className="feedback-state" role="alert"><p>{message}</p>
    {onRetry && <button type="button" className="button" onClick={onRetry}>Retry</button>}
  </div>;
}
