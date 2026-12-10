import { useCallback, useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../auth/auth-context.js';
import { DataTable, EmptyState, ErrorState, FormCard, LoadingState, PageHeader, Pagination, SearchBar } from '../components/AdminComponents.jsx';

const PAGE_SIZE = 25;
const ERR = (error) => error?.response?.data?.error?.message || error?.message || 'The request could not be completed.';

function EmployeeManager({ hasPermission, addOnly }) {
  const pathname = useLocation().pathname;
  const heading = addOnly ? 'Add New Employee' : pathname.endsWith('/employee/list') ? 'Employee List' : 'Employee List';
  const [rows, setRows] = useState([]); const [roles, setRoles] = useState([]); const [page, setPage] = useState(1); const [pages, setPages] = useState(0);
  const [term, setTerm] = useState(''); const [query, setQuery] = useState(''); const [state, setState] = useState('loading'); const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(''); const [editing, setEditing] = useState(null); const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: '', password: '' });
  const load = useCallback(async () => { setState('loading'); setError(''); try { const [employees, roleList] = await Promise.all([addOnly ? Promise.resolve({ data: { data: [], pagination: {} } }) : api.get('/admin/staff/employees', { params: { page, limit: PAGE_SIZE, q: query || undefined } }), api.get('/admin/staff/roles/assignable')]); setRows(employees.data.data || []); setPages(employees.data.pagination?.pages || 0); setRoles(roleList.data.data || []); setState('ready'); } catch (e) { setError(ERR(e)); setState('error'); } }, [page, query, addOnly]);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);
  const reset = () => { setForm({ name: '', email: '', phone: '', role: '', password: '' }); setEditing(null); };
  const edit = (row) => { setEditing(row); setFeedback(''); setForm({ name: row.name, email: row.email, phone: row.phone || '', role: row.role?._id || '', password: '' }); };
  const save = async (event) => { event.preventDefault(); setSaving(true); setFeedback(''); try { const payload = { name: form.name.trim(), email: form.email.trim(), ...(form.phone.trim() ? { phone: form.phone.trim() } : {}), role: form.role };
      if (editing) await api.put(`/admin/staff/employees/${editing._id}`, { ...payload, version: editing.__v });
      else await api.post('/admin/staff/employees', { ...payload, password: form.password });
      setFeedback(editing ? 'Employee updated.' : 'Employee created. The employee must change the temporary password after signing in.'); reset(); await load();
    } catch (e) { setFeedback(ERR(e)); } finally { setSaving(false); } };
  const setStatus = async (row, status) => { setFeedback(''); try { await api.patch(`/admin/staff/employees/${row._id}/status`, { status, version: row.__v }); setFeedback('Employee status updated and existing sessions revoked.'); await load(); } catch (e) { setFeedback(ERR(e)); } };
  const resetPassword = async (row) => { const password = window.prompt(`Set a temporary password for ${row.name} (at least 12 characters):`); if (!password) return; setFeedback(''); try { await api.post(`/admin/staff/employees/${row._id}/password`, { password, version: row.__v }); setFeedback('Temporary password set. Existing sessions revoked; password change required at next login.'); await load(); } catch (e) { setFeedback(ERR(e)); } };
  const columns = [
    { key: 'name', label: 'Employee', render: (row) => <><strong>{row.name}</strong><br />{row.email}</> }, { key: 'phone', label: 'Phone', render: (row) => row.phone || '—' },
    { key: 'role', label: 'Role', render: (row) => row.role?.name || 'No active role' }, { key: 'status', label: 'Status' },
    { key: 'lastLoginAt', label: 'Last login', render: (row) => row.lastLoginAt ? new Date(row.lastLoginAt).toLocaleString() : 'Never' },
    { key: 'actions', label: 'Actions', render: (row) => <div className="employee-actions"><button type="button" className="button secondary" disabled={!hasPermission('employee.update')} onClick={() => edit(row)}>Edit</button><button type="button" className="button secondary" disabled={!hasPermission('employee.update')} onClick={() => resetPassword(row)}>Reset password</button><select aria-label={`Employee status for ${row.name}`} value={row.status} disabled={!hasPermission('employee.update_status')} onChange={(event) => setStatus(row, event.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option></select></div> },
  ];
  return <main className="admin-page"><PageHeader title={heading} subtitle="Manage staff access. Temporary passwords are hashed and never shown after saving." />{feedback && <p role="status">{feedback}</p>}
    {hasPermission(editing ? 'employee.update' : 'employee.create') && <FormCard title={editing ? `Edit ${editing.name}` : 'Employee Account'}><form className="content-form" onSubmit={save}>
      <label>Full name<input required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label>Email<input required type="email" maxLength={254} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label>Phone<input maxLength={30} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label><label>Role<select required value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="">Select role</option>{roles.map((role) => <option key={role._id} value={role._id}>{role.name}</option>)}</select></label>
      {!editing && <label>Temporary password<input required type="password" minLength={12} maxLength={72} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /><small>12 to 72 characters. It is never returned by the API.</small></label>}
      <button className="button" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save Employee' : 'Create Employee'}</button>{editing && <button type="button" className="button secondary" onClick={reset}>Cancel</button>}
    </form></FormCard>}
    {!addOnly && <FormCard title="Employees"><div className="product-filters"><SearchBar value={term} onChange={setTerm} onSearch={(value) => { setQuery(value.trim()); setPage(1); }} label="Search employees" /></div>{state === 'loading' ? <LoadingState /> : state === 'error' ? <ErrorState message={error} onRetry={load} /> : <><DataTable label="Employees" columns={columns} rows={rows} rowKey={(row) => row._id} empty={<EmptyState message="No employees found." />} /><Pagination page={page} pages={pages} onPage={setPage} /></>}</FormCard>}
  </main>;
}

function RoleManager({ hasPermission }) {
  const [roles, setRoles] = useState([]); const [permissions, setPermissions] = useState({ modules: [], permissions: [] }); const [state, setState] = useState('loading'); const [error, setError] = useState(''); const [feedback, setFeedback] = useState('');
  const [editing, setEditing] = useState(null); const [form, setForm] = useState({ name: '', modules: [], permissions: [], status: 'active' }); const [saving, setSaving] = useState(false);
  const load = useCallback(async () => { setState('loading'); setError(''); try { const [r, p] = await Promise.all([api.get('/admin/staff/roles'), api.get('/admin/staff/permissions')]); setRoles(r.data.data || []); setPermissions(p.data.data || { modules: [], permissions: [] }); setState('ready'); } catch (e) { setError(ERR(e)); setState('error'); } }, []);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);
  const reset = () => { setEditing(null); setForm({ name: '', modules: [], permissions: [], status: 'active' }); };
  const toggle = (key, value) => setForm((current) => ({ ...current, [key]: current[key].includes(value) ? current[key].filter((item) => item !== value) : [...current[key], value] }));
  const edit = (role) => { setEditing(role); setForm({ name: role.name, modules: role.modules || [], permissions: role.permissions || [], status: role.status }); setFeedback(''); };
  const save = async (event) => { event.preventDefault(); setSaving(true); setFeedback(''); try { if (editing) await api.put(`/admin/staff/roles/${editing._id}`, { ...form, version: editing.__v }); else await api.post('/admin/staff/roles', form); setFeedback('Role saved. Staff permissions update on their next request.'); reset(); await load(); } catch (e) { setFeedback(ERR(e)); } finally { setSaving(false); } };
  const archive = async (role) => { if (!window.confirm(`Archive role “${role.name}”? It must have no active employees assigned.`)) return; setFeedback(''); try { await api.delete(`/admin/staff/roles/${role._id}`, { data: { version: role.__v } }); setFeedback('Role archived.'); await load(); } catch (e) { setFeedback(ERR(e)); } };
  const columns = [{ key: 'name', label: 'Role' }, { key: 'modules', label: 'Modules', render: (role) => (role.modules || []).join(', ') || 'Custom permissions' }, { key: 'status', label: 'Status' }, { key: 'staff', label: 'System role', render: (role) => role.isSystem ? 'Protected' : 'Custom' }, { key: 'actions', label: 'Actions', render: (role) => <><button type="button" className="button secondary" disabled={role.isSystem || !hasPermission('role.update')} onClick={() => edit(role)}>Edit</button>{!role.isSystem && <button type="button" className="button secondary" disabled={!hasPermission('role.delete')} onClick={() => archive(role)}>Archive</button>}</> }];
  return <main className="admin-page"><PageHeader title="Employee Role Setup" subtitle="Assign only the permissions available to your own staff role." />{feedback && <p role="status">{feedback}</p>}
    {hasPermission(editing ? 'role.update' : 'role.create') && <FormCard title={editing ? 'Edit Role' : 'Create Role'}><form className="content-form" onSubmit={save}><label>Role name<input required minLength={2} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      <fieldset><legend>Permission modules</legend>{permissions.modules.map((module) => <label className="check-row" key={module}><input type="checkbox" checked={form.modules.includes(module)} onChange={() => toggle('modules', module)} />{module.replaceAll('_', ' ')}</label>)}</fieldset>
      <fieldset><legend>Individual permissions</legend>{permissions.permissions.map((permission) => <label className="check-row" key={permission}><input type="checkbox" checked={form.permissions.includes(permission)} onChange={() => toggle('permissions', permission)} />{permission}</label>)}</fieldset>
      {editing && <label>Status<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>}
      <button className="button" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save Role' : 'Create Role'}</button>{editing && <button type="button" className="button secondary" onClick={reset}>Cancel</button>}
    </form></FormCard>}
    <FormCard title="Roles">{state === 'loading' ? <LoadingState /> : state === 'error' ? <ErrorState message={error} onRetry={load} /> : <DataTable label="Roles" columns={columns} rows={roles} rowKey={(role) => role._id} empty={<EmptyState message="No roles configured." />} />}</FormCard>
  </main>;
}

export function EmployeeRoleManagementPage() {
  const path = useLocation().pathname; const { hasPermission } = useAuth(); const rolesMode = path.startsWith('/admin/custom-role'); const addOnly = path.endsWith('/add-new');
  return <><nav className="page-tabs" aria-label="Employee management sections"><NavLink to="/admin/employee/list">Employees</NavLink><NavLink to="/admin/employee/add-new">Add Employee</NavLink><NavLink to="/admin/custom-role/create">Roles & Permissions</NavLink></nav>{rolesMode ? <RoleManager hasPermission={hasPermission} /> : <EmployeeManager hasPermission={hasPermission} addOnly={addOnly} />}</>;
}
