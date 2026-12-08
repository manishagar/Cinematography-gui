import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutDashboard, Image, Folder, FileText, Users, ChartNoAxesColumn, Settings, LogOut, Menu, X, Pencil, Ban, ChevronDown, ChevronUp } from 'lucide-react';
import api from '../utils/axiosConfig';
import '../css/ShreeVaniAdminDashboard.css';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry, themeQuartz } from 'ag-grid-community';

ModuleRegistry.registerModules([AllCommunityModule]);
const bannerGridTheme = themeQuartz.withParams({ accentColor: '#b8522c', headerBackgroundColor: '#f7f3ef', foregroundColor: '#34233c' });
import { apiError, getFieldErrors, getGeneralErrors, createBanner, deactivateBanner, getBannerDetails, updateBanner, fetchBannerImage } from '../components/bannerApi';
import '../css/Banners.css';

const menuItems = [
  { label: 'Dashboard', icon: LayoutDashboard, path: '/shree-vani/admin/dashboard' },
  { label: 'Banner Management', icon: Image, path: '/shree-vani/admin/banner' },
  { label: 'Folder Management', icon: Folder, path: '/shree-vani/admin/folders' },
  { label: 'File Management', icon: FileText, path: '/shree-vani/admin/files' },
  { label: 'Reports', icon: ChartNoAxesColumn, path: '/shree-vani/admin/reports' },
  {
    label: 'Settings',
    icon: Settings,
    children: [
      {
        label: 'User Settings',
        path: '/shree-vani/admin/settings/profile'
      },
      {
        label: 'Change Password',
        path: '/shree-vani/admin/settings/change-password'
      }
    ]
  }
];

const initial = {
  bannerType: 'TEXT', title: '', subtitle: '', altText: '',
  backgroundColor: '#0f172a', textColor: '#ffffff',
  active: true, startsAt: '', endsAt: '',
};
export default function BannerManagement() {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const logoutInProgress = useRef(false);

  const logout = async () => {
    if (logoutInProgress.current) return;
    logoutInProgress.current = true;
    setLoggingOut(true);

    try {
      const storedToken = sessionStorage.getItem('svAdminToken');
      if (storedToken?.trim()) {
        const token = storedToken.trim().replace(/^Bearer\s+/i, '');
        const response = await api.post('/admin/users/admin/logout', null, {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 10000,
        });
        if (String(response.data?.status || '').toUpperCase() !== 'SUCCESS') {
          console.warn('Local logout completed, but the server did not confirm logout.');
        }
      }
    } catch {
      // Do not retain the local session if the API is unavailable or the token expired.
      console.warn('Local logout completed, but the logout API request failed.');
    } finally {
      sessionStorage.removeItem('svAdminToken');
      // Remove a cached default header if the shared client has one.
      if (api.defaults?.headers?.common) {
        delete api.defaults.headers.common.Authorization;
        delete api.defaults.headers.common.authorization;
      }
      navigate('/shree-vani/admin/login', { replace: true });
    }
  };
  useEffect(() => { if (!sessionStorage.getItem('svAdminToken')) navigate('/shree-vani/admin/login', { replace: true }); }, [navigate]);

  const [form, setForm] = useState(initial);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [message, setMessage] = useState('');
  const [rowData, setRowData] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const gridRef = useRef(null);
  const editorRef = useRef(null);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [deactivating, setDeactivating] = useState(null);
  const fileInput = useRef(null);

  useEffect(() => {
    if (!file) {
      setPreview('');
      if (!editingId || !form.imageUrl) return;
      const controller = new AbortController();
      let url;
      fetchBannerImage(form.imageUrl, true, controller.signal).then(blob => {
        if (!controller.signal.aborted) { url = URL.createObjectURL(blob); setPreview(url); }
      }).catch(() => {});
      return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
    }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file, editingId, form.imageUrl]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setListError('');
    getBannerDetails(form.bannerType, controller.signal)
      .then(data => { if (!controller.signal.aborted) setRowData(data); })
      .catch(err => { if (!controller.signal.aborted) setListError(apiError(err)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload, form.bannerType]);

  function change(event) {
    const { name, value, type, checked } = event.target;
    setForm(previous => ({ ...previous, [name]: type === 'checkbox' ? checked : value }));
    setFieldErrors(previous => { const next = { ...previous }; delete next[name]; return next; });
  }
  function chooseType(type) {
    setEditingId(null);
    setRowData([]);
    gridRef.current?.api?.paginationGoToFirstPage();
    setLoading(true);
    setForm({ ...initial, bannerType: type });
    setFile(null); setError(''); setFieldErrors({});
    if (fileInput.current) fileInput.current.value = '';
  }
  function chooseFile(event) {
    setError('');
    setFieldErrors(previous => { const next = { ...previous }; delete next.image; return next; });
    const selected = event.target.files?.[0];
    if (!selected) { setFile(null); return; }
    if (!['image/png', 'image/jpeg','image/jfif','image/x-jfif'].includes(selected.type) || selected.size === 0 || selected.size > 10 * 1024 * 1024) {
      setError('Choose a nonempty PNG or JPEG file up to 10 MB.');
      event.target.value = ''; setFile(null); return;
    }
    setFile(selected);
  }
  async function submit(event) {
    event.preventDefault();
    if (savingRef.current) return;

    setError('');
    setMessage('');
    setFieldErrors({});
    savingRef.current = true;
    setSaving(true);

    try {
      const formatDate = value => {
        if (!value) return null;
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) throw new Error('Invalid date format.');
        return date.toISOString();
      };

      const startsAt = formatDate(form.startsAt);
      const endsAt = formatDate(form.endsAt);
      // Backend performs required-field validation; do not block the request here.
      const requestData = {
        bannerType: form.bannerType,
        subtitle: form.subtitle,
        active: form.active,
        altText: form.bannerType === 'IMAGE' ? form.altText : null,
        backgroundColor: form.bannerType === 'TEXT' ? form.backgroundColor : null,
        textColor: form.bannerType === 'TEXT' ? form.textColor : null,
        title: form.title.trim(),
        startsAt,
        endsAt,
      };
      if (editingId !== null) await updateBanner(editingId, requestData, file);
      else await createBanner(requestData, file);
      setMessage(editingId !== null ? 'Banner updated successfully.' : 'Banner saved successfully.');
      setEditingId(null);
      setForm({ ...initial, bannerType: form.bannerType });
      setFile(null);
      if (fileInput.current) fileInput.current.value = '';
      gridRef.current?.api?.paginationGoToFirstPage();
      setReload(value => value + 1);
    } catch (err) {
      const fields = getFieldErrors(err);
      setFieldErrors(fields);
      setError(Object.keys(fields).length ? getGeneralErrors(err) : apiError(err));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function cancelEdit() {
    setEditingId(null); setForm({ ...initial, bannerType: form.bannerType });
    setFile(null); setError(''); setFieldErrors({});
    if (fileInput.current) fileInput.current.value = '';
  }
  function editBanner(data) {
    if (savingRef.current || deactivating !== null) return;
    const localDate = value => {
      if (!value) return '';
      const date = new Date(/(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? value : value + 'Z');
      if (Number.isNaN(date.getTime())) return '';
      return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    };
    setEditingId(data.bannerId);
    setForm({
      ...initial, ...data, title: data.title ?? '', subtitle: data.subtitle ?? '', altText: data.altText ?? '',
      backgroundColor: data.backgroundColor ?? initial.backgroundColor, textColor: data.textColor ?? initial.textColor,
      startsAt: localDate(data.startsAt), endsAt: localDate(data.endsAt)
    });
    setFile(null); setError(''); setFieldErrors({}); setMessage('');
    editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async function deactivate(id) {
    if (deactivating !== null || savingRef.current) return;
    if (!window.confirm("Deactivate this banner?")) return;
    setDeactivating(id); setMessage(''); setListError('');
    try {
      await deactivateBanner(id); if (editingId === id) cancelEdit(); setMessage('Banner deactivated successfully.');
      setReload(value => value + 1);
    } catch (err) { setListError(apiError(err)); }
    finally { setDeactivating(null); }
  }
  return <div className="svd-app svb-admin-shell">
    {sidebarOpen && <button type="button" className="svd-overlay" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)} />}
    <aside id="svb-admin-sidebar" aria-label="Admin sidebar" className={`svd-sidebar ${sidebarOpen ? 'svd-sidebar-open' : ''}`}>
      <button type="button" className="svb-sidebar-close" aria-label="Close menu" onClick={() => setSidebarOpen(false)}><X size={20} /></button>
      <div className="svd-logo">
        <img
          src="/images/Logo.png"
          alt="Shree Vani logo"
          style={{
            width: 48,
            height: 48,
            objectFit: 'contain',
            flexShrink: 0,
          }}
        />
        <div>
          <strong>Shree Vani</strong>
          <small>Admin Portal</small>
        </div>
      </div>
      <nav className="svd-navigation" aria-label="Admin navigation">
        {menuItems.map(item => (
          item.children ? (
            <div key={item.label}>
              <button type="button" className="svd-nav-item"
                aria-expanded={settingsOpen} aria-controls="svb-settings-submenu"
                onClick={() => setSettingsOpen(value => !value)}>
                <item.icon size={23} />
                <span>{item.label}</span>
                <span style={{ marginLeft: 'auto' }}>
                  {settingsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </span>
              </button>
              {settingsOpen && (
                <div id="svb-settings-submenu" style={{ paddingLeft: 24 }}>
                  {item.children.map(child => (
                    <button key={child.path} type="button" className="svd-nav-item"
                      style={{ fontSize: 13 }}
                      onClick={() => { setSidebarOpen(false); navigate(child.path); }}>
                      <span>{child.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <button key={item.label} type="button"
              aria-current={item.label === 'Banner Management' ? 'page' : undefined}
              className={`svd-nav-item ${item.label === 'Banner Management' ? 'active' : ''}`}
              onClick={() => { setSidebarOpen(false); navigate(item.path); }}>
              <item.icon size={23} fill={item.label === 'Folder Management' ? 'currentColor' : 'none'} />
              <span>{item.label}</span>
            </button>
          )
        ))}
      </nav>
      <button type="button" className="svd-logout" onClick={logout} disabled={loggingOut} aria-busy={loggingOut}><LogOut size={23} />{loggingOut ? 'Logging out...' : 'Logout'}</button>
    </aside>
    <div className="svd-main-shell">
      <header className="svd-topbar">
        <button type="button" className="svb-menu-toggle" aria-label="Toggle admin menu" aria-controls="svb-admin-sidebar" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(value => !value)}><Menu size={24} /></button>
        <strong>Banner Management</strong>
      </header>
      <main className="svb-management">
        <div className="svb-workspace"><div className="svb-page-heading"><div><span className="svb-kicker">CONTENT STUDIO</span><h1>Banner Management</h1></div><span className="svb-heading-mark">✦</span></div>

          {message && <p className="svb-success" role="status">{message}</p>}
          <div className="svb-editor-layout">
            <form ref={editorRef} className="svb-form" onSubmit={submit} noValidate>
              <fieldset disabled={saving}>
                <legend>{editingId !== null ? `Update banner #${editingId}` : "Create a banner"}</legend><p className="svb-form-intro">Choose a format, personalize the design, and preview before publishing.</p>
                <div className="svb-radio-group">
                  <label><input type="radio" name="bannerType" disabled={editingId !== null} value="IMAGE" checked={form.bannerType === 'IMAGE'} onChange={() => chooseType('IMAGE')} /> Upload Image</label>
                  <label><input type="radio" name="bannerType" disabled={editingId !== null} value="TEXT" checked={form.bannerType === 'TEXT'} onChange={() => chooseType('TEXT')} /> Write Text</label>
                </div>
                {fieldErrors.bannerType && <small className="svb-field-error" role="alert">{fieldErrors.bannerType}</small>}
                {form.bannerType === 'IMAGE' && <div className="svb-field">
                  <label htmlFor="svb-image">Banner image</label>
                  <input ref={fileInput} id="svb-image" type="file" accept="image/png,image/jpeg" onChange={chooseFile} />
                  <small>{editingId !== null ? "Choose a replacement image or leave empty to retain the existing image." : "PNG or JPEG, maximum 10 MB. Suggested shape: 16:9."}</small>{fieldErrors.image && <small className="svb-field-error" role="alert">{fieldErrors.image}</small>}
                </div>}

                <div className="svb-field">
                  <label htmlFor="svb-title">Title</label>

                  <input
                    id="svb-title"
                    name="title"
                    type="text"
                    value={form.title}
                    onChange={change}
                    maxLength={200}
                    aria-invalid={Boolean(fieldErrors.title)}
                    className={
                      fieldErrors.title ? 'svb-input-error' : ''
                    }
                    placeholder="Welcome to Shree Vani"
                  />

                  {fieldErrors.title && (
                    <small
                      className="svb-field-error"
                      role="alert"
                    >
                      {fieldErrors.title}
                    </small>
                  )}
                </div>

                <div className="svb-field"><label htmlFor="svb-subtitle">Description</label><textarea id="svb-subtitle" name="subtitle" value={form.subtitle} onChange={change} maxLength={1000} rows={4} aria-invalid={Boolean(fieldErrors.subtitle)} className={fieldErrors.subtitle ? "svb-input-error" : ""} placeholder="Write your announcement here..." />{fieldErrors.subtitle && <small className="svb-field-error" role="alert">{fieldErrors.subtitle}</small>}</div>
                {form.bannerType === 'IMAGE' && <div className="svb-field"><label htmlFor="svb-alt">Image description for accessibility</label><input id="svb-alt" name="altText" value={form.altText} onChange={change} maxLength={250} aria-invalid={Boolean(fieldErrors.altText)} className={fieldErrors.altText ? "svb-input-error" : ""} placeholder="Describe the banner image" />{fieldErrors.altText && <small className="svb-field-error" role="alert">{fieldErrors.altText}</small>}</div>}
                {form.bannerType === 'TEXT' && <div className="svb-field-pair">
                  <div className="svb-field"><label htmlFor="svb-bg">Background colour</label><input id="svb-bg" name="backgroundColor" type="color" value={form.backgroundColor} onChange={change} />{fieldErrors.backgroundColor && <small className="svb-field-error" role="alert">{fieldErrors.backgroundColor}</small>}</div>
                  <div className="svb-field"><label htmlFor="svb-fg">Text colour</label><input id="svb-fg" name="textColor" type="color" value={form.textColor} onChange={change} />{fieldErrors.textColor && <small className="svb-field-error" role="alert">{fieldErrors.textColor}</small>}</div>
                </div>}
                <div className="svb-field-pair">
                  <div className="svb-field"><label htmlFor="svb-start">Start date (optional)</label><input id="svb-start" type="datetime-local" name="startsAt" value={form.startsAt} onChange={change} />{fieldErrors.startsAt && <small className="svb-field-error" role="alert">{fieldErrors.startsAt}</small>}</div>
                  <div className="svb-field"><label htmlFor="svb-end">End date (optional)</label><input id="svb-end" type="datetime-local" name="endsAt" value={form.endsAt} onChange={change} />{fieldErrors.endsAt && <small className="svb-field-error" role="alert">{fieldErrors.endsAt}</small>}</div>
                </div>
                <label className="svb-checkbox"><input type="checkbox" name="active" disabled={editingId !== null} checked={form.active} onChange={change} /> Active</label>
                {fieldErrors.active && <small className="svb-field-error" role="alert">{fieldErrors.active}</small>}
                {error && <p role="alert" className="svb-error" style={{ whiteSpace: 'pre-line' }}>{error}</p>}
                <div className="svb-form-actions">

                  <button
                    className="svb-primary"
                    type="submit"
                  >
                    {saving
                      ? 'Saving...'
                      : editingId !== null
                        ? 'Update Banner'
                        : 'Save Banner'}
                  </button>

                  {editingId !== null && (
                    <button
                      type="button"
                      className="svb-primary"
                      onClick={cancelEdit}
                    >
                      Cancel Update
                    </button>
                  )}

                </div>
              </fieldset>
            </form>
            <aside className="svb-preview" aria-label="Banner preview">
              <h2>Live preview <span className="svb-live-dot">● LIVE</span></h2><p className="svb-preview-note">Your banner updates as you edit its details.</p>
              <article className="svb-card" style={form.bannerType === 'TEXT' ? { backgroundColor: form.backgroundColor, color: form.textColor } : { backgroundColor: '#0f172a', color: '#ffffff' }}>
                {form.bannerType === 'IMAGE' && (preview ? <div className="svb-card-image"><img src={preview} alt={form.altText || 'Selected banner'} /></div> : <p className="svb-placeholder">Choose an image to preview</p>)}
                <div className="svb-card-copy"><h3>{form.title || 'Your banner title'}</h3><p>{form.subtitle || 'Your announcement appears here.'}</p></div>
              </article>
            </aside>
          </div>
          <section className="svb-library" aria-labelledby="svb-saved-heading">
            <div className="svb-library-heading"><div><span className="svb-kicker">YOUR COLLECTION</span><h2 id="svb-saved-heading">Saved {form.bannerType === 'TEXT' ? 'Text' : 'Image'} banners</h2></div><span>Total records: {rowData.length}</span></div>
            {loading ? <p className="svb-list-status" role="status">Loading banners...</p> : listError ? <p className="svb-error" role="alert">{listError}</p> : <>
              <div className="svb-ag-grid">
                <AgGridReact
                  theme={bannerGridTheme}
                  ref={gridRef}
                  rowData={rowData}
                  pagination={true}
                  paginationPageSize={10}
                  paginationPageSizeSelector={[10, 20, 50, 100]}
                  getRowId={({ data }) => String(data.bannerId ?? data.id)}
                  defaultColDef={{ resizable: true, sortable: true, filter: true, flex: 1, minWidth: 120 }}
                  overlayNoRowsTemplate="No banners found for the selected type."
                  columnDefs={[
                    {
                      headerName: 'ID',
                      valueGetter: ({ data }) => data.bannerId ?? data.id,
                      flex: 0,
                      width: 90,
                      minWidth: 80
                    },
                    {
                      field: 'title',
                      headerName: 'Title',
                      minWidth: 180
                    },
                    {
                      field: 'subtitle',
                      headerName: 'Description',
                      minWidth: 200
                    },
                    {
                      field: 'bannerType',
                      headerName: 'Type'
                    },
                    ...(form.bannerType === 'IMAGE' ? [
                      {
                        field: 'altText',
                        headerName: 'Image Description'
                      }
                    ] : []),
                    {
                      field: 'active',
                      headerName: 'Status',
                      valueFormatter: ({ value }) =>
                        value ? 'Enabled' : 'Inactive'
                    },
                    {
                      field: 'startsAt',
                      headerName: 'Start Date'
                    },
                    {
                      field: 'endsAt',
                      headerName: 'End Date'
                    },
                    {
                      headerName: 'Action',
                      sortable: false,
                      filter: false,
                      minWidth: 130,
                      pinned: 'right',

                      cellRenderer: ({ data }) => (
                        <div className="svb-grid-actions">

                          <button
                            type="button"
                            className="svb-icon-edit"
                            title="Update banner"
                            aria-label="Update banner"
                            disabled={saving || deactivating !== null}
                            onClick={() => editBanner(data)}
                          >
                            <Pencil size={18} />
                          </button>

                          <button
                            type="button"
                            className="svb-icon-deactivate"
                            title="Deactivate banner"
                            aria-label="Deactivate banner"
                            disabled={
                              !data.active ||
                              saving ||
                              deactivating !== null
                            }
                            onClick={() => deactivate(data.bannerId)}
                          >
                            <Ban size={18} />
                          </button>

                        </div>
                      )
                    }
                  ]}
                />
              </div>

            </>}
          </section>
        </div>
      </main>
    </div>
  </div>;
}
