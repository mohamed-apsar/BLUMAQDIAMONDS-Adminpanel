
import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { routes } from '../src/routes/catalog.js';
import { createAdminApi } from '../src/api/client.js';

// Test artifact location
const artifact = (name) =>
  fileURLToPath(
    new URL(
      '../../coverage/admin-phase4-2/' + name,
      import.meta.url
    )
  );

// Prevent requests to the actual backend and external services
test.beforeEach(async ({ page, baseURL }) => {
  await page.context().route('**/*', async (route) => {
    const url = new URL(route.request().url());

    if (url.pathname === '/api/admin/dashboard/analytics') {
      const dashboardPageUrl = route.request().frame().url();
      if (dashboardPageUrl.includes('dashboardFail=1')) {
        return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'ANALYTICS_UNAVAILABLE', message: 'Temporary failure' } }) });
      }
      if (dashboardPageUrl.includes('dashboardDenied=1')) {
        return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'FORBIDDEN', message: 'Permission denied' } }) });
      }
      if (dashboardPageUrl.includes('dashboardDelay=1')) await new Promise((resolve) => setTimeout(resolve, 350));
      const metrics = {
        totalSale: { availability: 'unavailable', value: null, reason: 'financial_rules_deferred' },
        totalProducts: { availability: 'available', value: 18 },
        totalCustomers: { availability: 'available', value: 3 },
        orders: { pending: { availability: 'available', value: 1 }, confirmed: { availability: 'available', value: 2 }, processing: { availability: 'available', value: 0 }, delivered: { availability: 'available', value: 4 } },
      };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { asOf: new Date().toISOString(), period: { kind: 'all_time_snapshot' }, metrics } }) });
    }
    if (url.pathname === '/api/settings/admin/system/analytics') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { __v: 0, analytics: { enabled: false, consentRequired: true } } }) });
    }
    if (url.pathname === '/api/settings/admin/system/environment') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { NODE_ENV: 'test', PORT: 5000, USER_SITE_URL: '', ADMIN_PANEL_URL: '', DEV_PREVIEW_DRAFTS: false, UPLOAD_MAX_IMAGE_MB: 5, UPLOAD_MAX_VIDEO_MB: 50 } }) });
    }
    if (url.pathname === '/api/settings/admin/integrations/status') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { providers: [] } }) });
    }
    if (url.pathname === '/api/admin/commerce/wishlists') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [], pagination: { total: 0, page: 1, limit: 25, pages: 0 } }) });
    }
    if (url.pathname === '/api/admin/commerce/deals') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
    }
    if (url.pathname === '/api/products/admin/list') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [], pagination: { total: 0, page: 1, limit: 20, pages: 0 } }) });
    }
    if (url.pathname === '/api/categories/admin/list') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
        success: true,
        data: [{ _id: 'fixture-category', name: 'Rings', slug: 'rings', thumbImage: null, showOnHome: true, displayOrder: 0, status: 'active', __v: 0 }],
        pagination: { total: 1, page: Number(url.searchParams.get('page') || 1), limit: Number(url.searchParams.get('limit') || 20), pages: 1 },
      }) });
    }
    if (url.pathname.startsWith('/api/categories/admin/')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
        success: true, data: { _id: 'fixture-category', name: 'Rings', slug: 'rings', thumbImage: null, showOnHome: true, displayOrder: 0, status: 'active', __v: 0 },
      }) });
    }
    if (url.pathname.startsWith('/api/admin/auth/')) {
      const profile = { id: 'fixture-staff', name: 'Fixture Admin', email: 'admin@example.test', isSuperAdmin: true, permissions: [] };
      const data = url.pathname.endsWith('/me') ? profile
        : url.pathname.endsWith('/login') ? { staff: profile }
          : url.pathname.includes('/csrf') ? { csrfToken: 'synthetic-csrf-token' }
            : url.pathname.endsWith('/logout') ? { loggedOut: true }
              : { refreshed: true };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    }

    return url.origin === baseURL &&
      !url.pathname.startsWith('/api/')
      ? route.continue()
      : route.abort();
  });
});

// TEST 1 — Verify all registered routes
test('starts, redirects and registers every mapped and proposed route', async ({ page }) => {
  test.setTimeout(120000);
  const failures = [];

  page.on('pageerror', (error) =>
    failures.push(error.message)
  );

  await page.goto('/');

  await expect(page).toHaveURL(/\/admin$/);

  expect(routes).toHaveLength(44);

  expect(
    new Set(routes.map(({ path }) => path)).size
  ).toBe(44);

  for (const { path, title } of routes) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });

    if (path === '/admin/auth/login') {
      await expect(page).toHaveURL(/\/admin$/);
    } else {
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
    }
  }

  await page.goto('/admin/missing');

  await expect(
    page.getByRole('heading', {
      name: 'Page not found',
    })
  ).toBeVisible();

  expect(failures).toEqual([]);
});

test('renders responsive staff login and accepts the isolated fixture session', async ({ page }) => {
  let authenticated = false;
  const runtimeErrors = [];
  page.on('pageerror', (error) => runtimeErrors.push(error.message));
  await page.route('**/api/admin/auth/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/me') && !authenticated) {
      return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Sign in required' } }) });
    }
    if (path.endsWith('/csrf/refresh') && !authenticated) {
      return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Sign in required' } }) });
    }
    if (path.endsWith('/login')) authenticated = true;
    return route.fallback();
  });
  await page.setViewportSize({ width: 1875, height: 841 });
  await page.goto('/admin/auth/login');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.locator('.sidebar')).toHaveCount(0);
  const screenshotDir = fileURLToPath(new URL('../../coverage/phase4-3/', import.meta.url));
  await mkdir(screenshotDir, { recursive: true });
  await page.screenshot({ path: screenshotDir + '/admin-login-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.login-card')).toBeVisible();
  await page.screenshot({ path: screenshotDir + '/admin-login-mobile.png', fullPage: true });
  await page.getByLabel('Email address').fill('admin@example.test');
  await page.getByRole('textbox', { name: 'Password' }).fill('SyntheticPass123!');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.setViewportSize({ width: 1875, height: 841 });
  await expect(page.locator('.sidebar')).toBeVisible();
  expect(runtimeErrors).toEqual([]);
});

test('denies a direct Admin route when the fixture role lacks its permission', async ({ page }) => {
  await page.route('**/api/admin/auth/me', (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ success: true, data: { id: 'limited-staff', name: 'Limited Staff', email: 'limited@example.test', isSuperAdmin: false, permissions: ['dashboard.view'] } }),
  }));
  await page.goto('/admin/category/view');
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Categories' })).toHaveCount(0);
});

test('Category Setup keeps view-only roles away from category mutations', async ({ page }) => {
  await page.route('**/api/admin/auth/me', (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ success: true, data: { id: 'category-viewer', name: 'Category Viewer', email: 'viewer@example.test', isSuperAdmin: false, permissions: ['category.view'] } }),
  }));
  await page.goto('/admin/category/view');
  await expect(page.getByRole('heading', { name: 'Category Setup' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Category List (1)' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'cannot create or edit' })).toBeVisible();
  await expect(page.getByLabel('Category Name* (EN)')).toHaveCount(0);
  await expect(page.getByRole('switch')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^(Edit|Delete) / })).toHaveCount(0);
});

test('Category Setup retries list errors and redirects to login after session expiry', async ({ page }) => {
  let mode = 'unavailable';
  await page.route('**/api/categories/admin/list**', (route) => {
    if (mode === 'unavailable') return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'UNAVAILABLE', message: 'Temporary failure' } }) });
    if (mode === 'expired') return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Session expired' } }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [], pagination: { total: 0, page: 1, limit: 20, pages: 0 } }) });
  });
  await page.route('**/api/admin/auth/refresh', (route) => route.fulfill({
    status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Session expired' } }),
  }));
  await page.goto('/admin/category/view');
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  mode = 'available';
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('heading', { name: 'Category List (0)' })).toBeVisible();
  mode = 'expired';
  await page.getByLabel('Search here').fill('Rings');
  await page.locator('.category-list-tools').getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/\/admin\/auth\/login$/);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});

async function syntheticPng(page, width = 32, height = 32) {
  const dataUrl = await page.evaluate(async ({ width, height }) => {
    const canvas = globalThis.document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.fillStyle = '#b87b32';
    context.fillRect(0, 0, width, height);
    return canvas.toDataURL('image/png');
  }, { width, height });
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

test('Category Setup creates, edits, toggles and archives categories through the protected UI', async ({ page }) => {
  const categories = [
    { _id: 'category-rings', name: 'Rings', slug: 'rings', thumbImage: null, showOnHome: true, displayOrder: 0, status: 'active', __v: 0 },
  ];
  let editCategory = categories[0];
  let archiveAttempts = 0;
  await page.route('**/api/categories/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const body = { success: true };
    if (url.pathname.endsWith('/admin/list')) {
      const q = (url.searchParams.get('q') || '').toLowerCase();
      const filtered = categories.filter(({ name }) => name.toLowerCase().includes(q));
      body.data = filtered;
      body.pagination = { total: filtered.length, page: 1, limit: 20, pages: 1 };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    }
    if (request.method() === 'POST' && url.pathname.endsWith('/create-with-logo')) {
      const name = decodeURIComponent(request.headers()['x-category-name']);
      const category = { _id: 'category-new', name, slug: 'new-category', thumbImage: null, showOnHome: true, displayOrder: 1, status: 'active', __v: 0 };
      categories.push(category);
      editCategory = category;
      body.data = category;
      return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(body) });
    }
    if (request.method() === 'GET' && url.pathname.endsWith('/category-new')) {
      body.data = editCategory;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    }
    if (request.method() === 'PUT' && url.pathname.endsWith('/category-new')) {
      const update = request.postDataJSON();
      editCategory = { ...editCategory, name: update.name || editCategory.name, showOnHome: update.showOnHome ?? editCategory.showOnHome, __v: editCategory.__v + 1 };
      categories[1] = editCategory;
      body.data = editCategory;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    }
    if (request.method() === 'DELETE' && url.pathname.endsWith('/category-new')) {
      if (archiveAttempts++ === 0) return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'CATEGORY_IN_USE', message: 'This category still has non-archived products.' } }) });
      categories.splice(1, 1);
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { archived: true } }) });
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'NOT_FOUND', message: 'Missing fixture' } }) });
  });

  await page.setViewportSize({ width: 1875, height: 841 });
  await page.goto('/admin/category/view');
  await expect(page.getByRole('heading', { name: 'Category Setup' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Category List (1)' })).toBeVisible();
  await expect(page.getByText('Browse')).toBeVisible();
  await page.screenshot({ path: artifact('phase4-5-category-desktop.png') });
  await page.getByLabel('Category Name* (EN)').fill('New Category');
  await page.getByLabel('Choose category logo image').setInputFiles({ name: 'category.png', mimeType: 'image/png', buffer: await syntheticPng(page) });
  await expect(page.getByAltText('New Category category logo preview')).toBeVisible();
  await page.getByRole('button', { name: 'Reset' }).first().click();
  await expect(page.getByLabel('Category Name* (EN)')).toHaveValue('');
  await expect(page.getByAltText('New Category category logo preview')).toHaveCount(0);
  await page.getByLabel('Category Name* (EN)').fill('New Category');
  await page.getByLabel('Choose category logo image').setInputFiles({ name: 'category.png', mimeType: 'image/png', buffer: await syntheticPng(page) });
  await expect(page.getByAltText('New Category category logo preview')).toBeVisible();
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('heading', { name: 'Category List (2)' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'created successfully' })).toBeVisible();

  await page.getByRole('button', { name: 'Edit New Category' }).click();
  await expect(page.getByLabel('Category Name* (EN)')).toHaveValue('New Category');
  await page.getByLabel('Category Name* (EN)').fill('Renamed Category');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText('Category updated successfully.')).toBeVisible();

  await page.getByRole('switch', { name: 'Show Renamed Category on home page' }).click();
  await expect(page.getByRole('switch', { name: 'Show Renamed Category on home page' })).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('button', { name: 'Delete Renamed Category' }).click();
  await expect(page.getByRole('dialog')).toContainText('non-archived products cannot be archived');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('still has non-archived products');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('heading', { name: 'Category List (1)' })).toBeVisible();
  await page.locator('.workspace').evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await expect(page.locator('.admin-footer')).toBeInViewport();
  await page.screenshot({ path: artifact('phase4-5-category-footer-desktop.png') });
});

test('Category Setup rejects a nonsquare image and preserves form state on server conflicts', async ({ page }) => {
  let listCalls = 0;
  await page.route('**/api/categories/admin/list**', async (route) => {
    listCalls++;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [], pagination: { total: 0, page: 1, limit: 20, pages: 0 } }) });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin/category/view');
  await page.getByLabel('Category Name* (EN)').fill('Wide Image');
  await page.getByLabel('Choose category logo image').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') });
  await expect(page.getByRole('alert').filter({ hasText: 'JPEG, PNG, or WebP' })).toBeVisible();
  await page.getByLabel('Choose category logo image').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: await syntheticPng(page, 40, 20) });
  await expect(page.getByRole('alert').filter({ hasText: 'square 1:1' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Category List (0)' })).toBeVisible();
  expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.document.documentElement.clientWidth)).toBe(true);
  await page.evaluate(() => globalThis.document.querySelector('.workspace')?.scrollTo(0, 0));
  await page.screenshot({ path: artifact('phase4-5-category-mobile.png'), fullPage: true });
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.evaluate(() => globalThis.document.querySelector('.workspace')?.scrollTo(0, 0));
  expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.document.documentElement.clientWidth)).toBe(true);
  await page.screenshot({ path: artifact('phase4-5-category-tablet.png'), fullPage: true });
  expect(listCalls).toBeGreaterThan(0);
});

test('Category Setup paginates search results and rolls back a failed homepage toggle', async ({ page }) => {
  const rows = Array.from({ length: 21 }, (_, index) => ({
    _id: `category-${index}`, name: `Category ${index}`, slug: `category-${index}`, thumbImage: null,
    showOnHome: true, displayOrder: index, status: 'active', __v: 0,
  }));
  await page.route('**/api/categories/admin/list**', async (route) => {
    const url = new URL(route.request().url());
    const pageNumber = Number(url.searchParams.get('page') || 1);
    const q = url.searchParams.get('q') || '';
    const filtered = rows.filter(({ name }) => name.includes(q));
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: filtered.slice((pageNumber - 1) * 20, pageNumber * 20), pagination: { total: filtered.length, page: pageNumber, limit: 20, pages: Math.ceil(filtered.length / 20) } }) });
  });
  await page.route('**/api/categories/category-0', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'UNAVAILABLE', message: 'Temporary failure' } }) }));
  await page.setViewportSize({ width: 1875, height: 841 });
  await page.goto('/admin/category/view');
  await expect(page.getByRole('heading', { name: 'Category List (21)' })).toBeVisible();
  await page.getByLabel('Search here').fill('Category 20');
  await page.locator('.category-list-tools').getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('heading', { name: 'Category List (1)' })).toBeVisible();
  await expect(page.getByText('Category 20')).toBeVisible();
  await page.locator('.category-list-tools').getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByRole('heading', { name: 'Category List (21)' })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Previous' }).click();
  const toggle = page.getByRole('switch', { name: 'Show Category 0 on home page' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('alert').filter({ hasText: 'server could not complete' })).toBeVisible();
});

test('shares one refresh across concurrent safe reads and never retries a write', async () => {
  const client = createAdminApi('http://fixture.invalid/api');
  let refreshCount = 0;
  const reads = new Map();
  client.defaults.adapter = async (config) => {
    if (config.url.includes('/admin/auth/csrf/refresh')) return { status: 200, data: { success: true, data: { csrfToken: 'fixture-csrf' } }, config, headers: {} };
    if (config.url.endsWith('/admin/auth/refresh')) { refreshCount++; return { status: 200, data: { success: true, data: { refreshed: true } }, config, headers: {} }; }
    if (config.method === 'post') {
      const error = new Error('unauthorized'); error.config = config; error.response = { status: 401 }; error.isAxiosError = true; throw error;
    }
    const count = (reads.get(config.url) || 0) + 1;
    reads.set(config.url, count);
    if (count === 1) { const error = new Error('unauthorized'); error.config = config; error.response = { status: 401 }; error.isAxiosError = true; throw error; }
    return { status: 200, data: { success: true, data: config.url }, config, headers: {} };
  };
  await Promise.all([client.get('/resource-a'), client.get('/resource-b')]);
  expect(refreshCount).toBe(1);
  await expect(client.post('/mutation', { value: 1 })).rejects.toThrow('Sign in is required.');
  expect(refreshCount).toBe(1);
});

test('serializes refresh across tabs with the shared origin lock', async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let lockTail = Promise.resolve();
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { dispatchEvent() {} } });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks: { request: async (_name, callback) => {
    const previous = lockTail;
    let release;
    lockTail = new Promise((resolve) => { release = resolve; });
    await previous;
    try { return await callback(); } finally { release(); }
  } } } });
  let refreshCount = 0;
  let activeRefreshes = 0;
  let maxConcurrentRefreshes = 0;
  const createTabClient = (path) => {
    const client = createAdminApi('http://fixture.invalid/api');
    let resourceCalls = 0;
    client.defaults.adapter = async (config) => {
      if (config.url.includes('/admin/auth/csrf/refresh')) return { status: 200, data: { success: true, data: { csrfToken: 'fixture-csrf' } }, config, headers: {} };
      if (config.url.endsWith('/admin/auth/refresh')) {
        activeRefreshes++;
        maxConcurrentRefreshes = Math.max(maxConcurrentRefreshes, activeRefreshes);
        await new Promise((resolve) => setTimeout(resolve, 25));
        refreshCount++;
        activeRefreshes--;
        return { status: 200, data: { success: true, data: { refreshed: true } }, config, headers: {} };
      }
      resourceCalls++;
      if (resourceCalls === 1) { const error = new Error('expired'); error.config = config; error.response = { status: 401 }; throw error; }
      return { status: 200, data: { success: true, data: path }, config, headers: {} };
    };
    return client;
  };
  try {
    const tabs = [createTabClient('/resource-a'), createTabClient('/resource-b')];
    await Promise.all([tabs[0].get('/resource-a'), tabs[1].get('/resource-b')]);
    expect(refreshCount).toBe(2);
    expect(maxConcurrentRefreshes).toBe(1);
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow); else delete globalThis.window;
    if (previousNavigator) Object.defineProperty(globalThis, 'navigator', previousNavigator); else delete globalThis.navigator;
  }
});

// TEST 2 — Sidebar navigation
test('expands, collapses, highlights and navigates menu groups', async ({ page }) => {
  await page.goto('/admin');

  const group = page.getByRole('button', {
    name: 'InHouse Products',
  });

  await expect(group).toHaveAttribute(
    'aria-expanded',
    'false'
  );

  await group.click();

  await expect(group).toHaveAttribute(
    'aria-expanded',
    'true'
  );

  await group.click();

  await expect(group).toHaveAttribute(
    'aria-expanded',
    'false'
  );

  await page.goto('/admin/product/add-new');

  await expect(group).toHaveAttribute(
    'aria-expanded',
    'true'
  );

  await page.getByRole('link', {
    name: 'Products',
    exact: true,
  }).click();

  await expect(
    page.getByRole('link', {
      name: 'Products',
      exact: true,
    })
  ).toHaveAttribute('aria-current', 'page');

  await page.getByRole('button', {
    name: 'Collapse sidebar',
  }).click();

  await expect(
    page.locator('.sidebar')
  ).toHaveCSS('width', '80px');

  await page.getByRole('button', {
    name: 'Expand sidebar',
  }).click();
});

// TEST 3 — Sidebar search
test('searches children, resets after navigation and shows no matches', async ({ page }) => {
  await page.goto('/admin');

  const search = page.getByRole('searchbox', {
    name: 'Search menu',
  });

  await search.fill('no matches expected');

  await expect(
    page.getByText('No matching menu items')
  ).toBeVisible();

  await search.fill('customer list');

  await page.getByRole('link', {
    name: 'Customer List',
  }).click();

  await expect(
    page.getByRole('heading', {
      name: 'Customer List',
      exact: true,
    })
  ).toBeVisible();

  await expect(search).toHaveValue('');
});

// TEST 4 — Policy tabs and profile dropdown
test('supports policy tabs and profile dropdown without non-auth API requests', async ({ page }) => {
  const requests = [];

  page.on('request', (request) => {
    if (
      new URL(request.url()).pathname.startsWith('/api/')
    ) {
      requests.push(request.url());
    }
  });

  const policyTabs = [
    ['Terms & Conditions', 'terms-condition'],
    ['Privacy Policy', 'privacy-policy'],
    ['Shipping and Return', 'shipping-and-return'],
    ['CSR Policy', 'csr-policy'],
  ];

  await page.goto(
    '/admin/business-settings/terms-condition'
  );

  for (const [label, suffix] of policyTabs) {
    const tab = page.getByRole('link', {
      name: label,
      exact: true,
    });

    await tab.click();

    await expect(page).toHaveURL(
      new RegExp(
        '/admin/business-settings/' + suffix + '$'
      )
    );

    await expect(tab).toHaveAttribute(
      'aria-current',
      'page'
    );

    await expect(
      page.getByRole('link', {
        name: 'Pages',
        exact: true,
      })
    ).toHaveClass(/is-active/);
  }

  await page.reload();

  await expect(
    page.getByRole('link', {
      name: 'CSR Policy',
      exact: true,
    })
  ).toHaveAttribute('aria-current', 'page');

  await page.goBack();

  await expect(page).toHaveURL(
    /\/shipping-and-return$/
  );

  await page.goForward();

  await expect(page).toHaveURL(/\/csr-policy$/);

  await page.locator('.profile summary').click();

  await expect(
    page.locator('.profile-menu')
  ).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(
    page.locator('.profile-menu')
  ).toBeHidden();

  expect(requests.every((url) => {
    const path = new URL(url).pathname;
    return path.startsWith('/api/admin/auth/') || path === '/api/admin/editorial/pages/terms-condition' || path === '/api/admin/editorial/pages/privacy-policy' || path === '/api/admin/editorial/pages/shipping-and-return' || path === '/api/admin/editorial/pages/csr-policy';
  })).toBe(true);
});

// TEST 5 — Shared Admin UI components
test('shared components handle search, date bounds, toggles, paging, dialog and states', async ({ page }) => {
  await page.goto('/tests/components.html');

  await expect(
    page.getByRole('status').filter({
      hasText: 'Loading',
    })
  ).toBeVisible();

  await expect(
    page.getByText('No data to show')
  ).toBeVisible();

  await expect(
    page.getByRole('cell', {
      name: 'Synthetic row',
    })
  ).toBeVisible();

  const result = page.locator('output');

  await page.getByRole('button', {
    name: 'Retry',
  }).click();

  await expect(result).toHaveText('Retried');

  await page.getByRole('searchbox').fill('Fixture');

  await page.getByRole('button', {
    name: 'Search',
    exact: true,
  }).click();

  await expect(result).toHaveText('Fixture');

  await page.getByLabel('Start Date').fill(
    '2026-01-01'
  );

  await expect(
    page.getByLabel('End Date')
  ).toHaveAttribute('min', '2026-01-01');

  await page.getByLabel('End Date').fill(
    '2026-01-05'
  );

  await page.getByRole('button', {
    name: 'Show Data',
  }).click();

  await expect(result).toHaveText(
    '2026-01-01 to 2026-01-05'
  );

  await page.getByRole('button', {
    name: 'Reset',
  }).click();

  await expect(
    page.getByLabel('Start Date')
  ).toHaveValue('');

  await page.getByRole('switch').click();

  await expect(
    page.getByRole('switch')
  ).toHaveAttribute('aria-checked', 'true');

  await expect(
    page.getByRole('button', {
      name: 'Previous',
    })
  ).toBeDisabled();

  await page.getByRole('button', {
    name: 'Next',
  }).click();

  await expect(
    page.getByText('Page 2 of 2')
  ).toBeVisible();

  await page.getByRole('button', {
    name: 'Open confirmation',
  }).click();

  await expect(
    page.getByRole('dialog')
  ).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(
    page.getByRole('dialog')
  ).toBeHidden();

  await page.getByRole('button', {
    name: 'Open confirmation',
  }).click();

  await page.getByRole('button', {
    name: 'Confirm',
    exact: true,
  }).click();

  await expect(result).toHaveText('Confirmed');
});

// TEST 6 — Reference desktop layout
test('loads dashboard analytics and shows only the deferred sale metric as unavailable', async ({ page }) => {
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByLabel(/Unavailable: Sales totals/)).toBeVisible();
  await expect(page.locator('.headline-stats')).toContainText('18');
  await expect(page.locator('.headline-stats')).toContainText('3');
  await expect(page.locator('.status-stats')).toContainText('0');
});

test('shows the dashboard loading state while analytics are in flight', async ({ page }) => {
  await page.goto('/admin?dashboardDelay=1');
  await expect(page.getByRole('status')).toContainText('Loading dashboard analytics');
  await expect(page.getByLabel(/Unavailable: Sales totals/)).toBeVisible();
});

test('shows an API permission denial without hiding unrelated dashboard context', async ({ page }) => {
  await page.goto('/admin?dashboardDenied=1');
  await expect(page.getByRole('alert')).toContainText('Access denied');
  await expect(page.getByRole('heading', { name: 'Business Analytics' })).toBeVisible();
});

test('shows a retry action after analytics failure and recovers on retry', async ({ page }) => {
  let attempts = 0;
  page.on('request', (request) => { if (request.url().endsWith('/api/admin/dashboard/analytics')) attempts++; });
  await page.goto('/admin?dashboardFail=1');
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable');
  await page.evaluate(() => globalThis.history.replaceState({}, '', '/admin'));
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByLabel(/Unavailable: Sales totals/)).toBeVisible();
  expect(attempts).toBeGreaterThanOrEqual(2);
});
test('captures desktop shell at reference raster dimensions', async ({ page }) => {
  await page.setViewportSize({
    width: 1875,
    height: 841,
  });

  await page.goto('/admin');

  await expect(
    page.locator('.sidebar')
  ).toHaveCSS('width', '354px');

  await expect(
    page.locator('.topbar')
  ).toHaveCSS('height', '82px');

  await expect(page.getByLabel(/Unavailable:/)).toHaveCount(1);
  await expect(page.locator('.headline-stats')).toContainText('18');
  await expect(page.locator('.headline-stats')).toContainText('3');
  await expect(page.locator('.status-stats')).toContainText('0');

  expect(
    (await page.locator('.page-header').boundingBox()).x
  ).toBe(399);

  const metrics = {};

  const selectors = [
    '.topbar',
    '.sidebar',
    '.topbar-brand img',
    '.sidebar-search',
    '.page-header',
    '.form-card',
    '.headline-stats',
    '.status-stats',
    '.admin-footer',
  ];

  for (const selector of selectors) {
    metrics[selector] = await page
      .locator(selector)
      .boundingBox();
  }

  await test.info().attach('geometry', {
    body: JSON.stringify(metrics, null, 2),
    contentType: 'application/json',
  });

  await page.screenshot({
    path: artifact('dashboard-1875x841.png'),
  });

  await writeFile(
    artifact('dashboard-geometry.json'),
    JSON.stringify(metrics, null, 2)
  );

  await page.goto('/admin/category/view');

  await expect(
    page.getByRole('heading', {
      name: 'Category Setup',
      exact: true,
    })
  ).toBeVisible();

  await page.screenshot({
    path: artifact('category-shell-1875x841.png'),
  });
});

// TESTS 7 AND 8 — Mobile and tablet responsiveness
for (const [width, height] of [
  [390, 844],
  [768, 1024],
]) {
  test(`responsive navigation at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({
      width,
      height,
    });

    await page.goto('/admin');

    if (width < 760) {
      await expect(
        page.getByRole('navigation', {
          name: 'Admin navigation',
        })
      ).toBeHidden();

      await page.getByRole('button', {
        name: 'Open navigation',
      }).click();

      await page.getByRole('button', {
        name: 'Orders',
      }).click();

      await page.getByRole('link', {
        name: 'All',
        exact: true,
      }).click();

      await expect(
        page.getByRole('navigation', {
          name: 'Admin navigation',
        })
      ).toBeHidden();

      await page.goto('/admin');

      await expect(
        page.getByRole('heading', {
          name: 'Dashboard',
        })
      ).toBeVisible();
    }

    expect(
      await page.locator('.workspace').evaluate(
        (node) =>
          node.scrollWidth <= node.clientWidth
      )
    ).toBe(true);

    await page.screenshot({
      path: artifact(
        `dashboard-${width}x${height}.png`
      ),
    });
  });
}

// TEST 9 — Isolated API client testing
test('API client configuration, successful response and safe handling for 401/403/404/429/500/network', async () => {
  expect(
    createAdminApi().defaults.baseURL
  ).toBe('http://localhost:5000/api');

  const client = createAdminApi(
    'http://example.invalid/api'
  );

  expect(
    client.defaults.baseURL
  ).toBe('http://example.invalid/api');

  expect(
    client.defaults.withCredentials
  ).toBe(true);

  client.defaults.adapter = async () => ({
    status: 200,
    data: {
      success: true,
      data: [],
    },
  });

  expect(
    (await client.get('/fixture')).data.data
  ).toEqual([]);

  client.defaults.adapter = async () => ({
    status: 200,
    data: {
      success: false,
      error: {
        message: 'raw',
      },
    },
  });

  await expect(
    client.get('/fixture')
  ).rejects.toThrow(
    'The request could not be completed.'
  );

  const errorCases = [
    [401, /Sign in/],
    [403, /permission/],
    [404, /not found/],
    [429, /Too many/],
    [500, /server could not/],
    [null, /Unable to reach/],
  ];

  for (const [status, message] of errorCases) {
    client.defaults.adapter = async () => {
      throw {
        response:
          status && {
            status,
            data: 'raw',
          },
      };
    };

    await expect(
      client.get('/fixture')
    ).rejects.toMatchObject({
      status,
      message: expect.stringMatching(message),
    });
  }
});

// TEST 10 — ADM-001 Third Party navigation regression
test('ADM-001: all Third Party tabs support navigation', async ({ page }) => {
  const requests = [];
  const failures = [];

  page.on('pageerror', (error) =>
    failures.push(error.message)
  );

  page.on('request', (request) => {
    if (
      new URL(request.url()).pathname.startsWith('/api/')
    ) {
      requests.push(request.url());
    }
  });

  await page.route('**/api/settings/admin/integrations/status', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
    success: true,
    data: { providers: [
      { provider: 'sms_twilio', category: 'sms', configured: false, active: false, mode: 'test' },
      { provider: 'mail_smtp', category: 'mail', configured: false, active: false, mode: 'test' },
      { provider: 'razorpay', category: 'payment', configured: false, active: false, mode: 'test' },
      { provider: 'recaptcha', category: 'security', configured: false, active: false, mode: 'test' },
      { provider: 'google_maps', category: 'maps', configured: false, active: false, mode: 'test' },
      { provider: 'fcm', category: 'push', configured: false, active: false, mode: 'test' },
      { provider: 'login_google', category: 'login', configured: false, active: false, mode: 'test' },
    ] },
  }) }));

  const thirdPartyTabs = [
    ['SMS Config', 'sms-module'],
    ['Mail Config', 'mail-config'],
    ['Payment Methods', 'payment-methods'],
    ['Recaptcha', 'recaptcha'],
    ['Google Map APIs', 'google-map-apis'],
    [
      'Push Notification Setup',
      'push-notification-setup',
    ],
    ['Social Media Login', 'social-media-login'],
  ];

  await page.goto(
    '/admin/business-settings/sms-module'
  );

  for (const [label, suffix] of thirdPartyTabs) {
    const tab = page.getByRole('link', {
      name: label,
      exact: true,
    });

    await expect(tab).toBeVisible();

    await tab.click();

    await expect(page).toHaveURL(
      new RegExp(
        '/admin/business-settings/' + suffix + '$'
      )
    );

    await expect(tab).toHaveAttribute(
      'aria-current',
      'page'
    );

    await expect(
      page.getByRole('link', {
        name: '3rd party',
        exact: true,
      })
    ).toHaveClass(/is-active/);

    await expect(
      page.getByRole('heading', {
        name: '3rd Party',
        exact: true,
      })
    ).toBeVisible();

    await expect(page.getByRole('table', { name: 'Provider status' })).toBeVisible();
    await expect(page.getByText(/Credentials, connection tests, and live integrations are unavailable/)).toBeVisible();
  }

  await page.reload();

  await expect(
    page.getByRole('link', {
      name: 'Social Media Login',
      exact: true,
    })
  ).toHaveAttribute('aria-current', 'page');

  await page.goBack();

  await expect(page).toHaveURL(
    /\/push-notification-setup$/
  );

  await expect(
    page.getByRole('link', {
      name: 'Push Notification Setup',
      exact: true,
    })
  ).toHaveAttribute('aria-current', 'page');

  await page.goForward();

  await expect(page).toHaveURL(
    /\/social-media-login$/
  );

  await expect(
    page.getByRole('link', {
      name: 'Social Media Login',
      exact: true,
    })
  ).toHaveAttribute('aria-current', 'page');

  await page.screenshot({
    path: artifact('third-party-tabs.png'),
  });

  expect(requests.every((url) => {
    const path = new URL(url).pathname;
    return path.startsWith('/api/admin/auth/') || path === '/api/settings/admin/integrations/status';
  })).toBe(true);
  expect(failures).toEqual([]);
});

test('Product List displays a live count and unavailable unverified values', async ({ page }) => {
  await page.route('**/api/admin/auth/me', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { id: 'catalog-admin', name: 'Catalog Admin', email: 'catalog@example.test', isSuperAdmin: false, permissions: ['product.view','product.create','product.update','product.archive'] } }) }));
  await page.route('**/api/products/admin/options', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { categories: [{ _id: 'cat-1', name: 'Rings', slug: 'rings' }], brands: [] } }) }));
  await page.route('**/api/products/admin/list**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [{ _id: 'prod-1', sku: 'SYN-001', slug: 'syn-001', name: 'Synthetic Ring', status: 'draft', isActive: true, verification: 'pending', priceVerification: 'pending', goldWeightG: null, goldPricePaise: null, diamondWeightCt: null, diamondPricePaise: null, __v: 0 }], pagination: { total: 1, page: 1, limit: 20, pages: 1 } }) }));
  await page.route('**/api/admin/auth/csrf/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { csrfToken: 'synthetic-csrf' } }) }));
  await page.goto('/admin/product/list/in_house');
  await expect(page.getByRole('heading', { name: 'In-House Product List' })).toBeVisible();
  await expect(page.getByText('1 products')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Synthetic Ring' })).toBeVisible();
  await expect(page.getByText('Unverified').first()).toBeVisible();
  await expect(page.getByText('Unavailable').first()).toBeVisible();
});

// TEST 11 — ADM-002 System Setup navigation regression
test('ADM-002: all System Setup tabs support navigation', async ({ page }) => {
  const requests = [];
  const failures = [];

  page.on('pageerror', (error) =>
    failures.push(error.message)
  );

  page.on('request', (request) => {
    if (
      new URL(request.url()).pathname.startsWith('/api/')
    ) {
      requests.push(request.url());
    }
  });

  await page.route('**/api/settings/admin/system/environment', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
    success: true, data: { NODE_ENV: 'test', PORT: 5000, USER_SITE_URL: 'http://127.0.0.1:5173' },
  }) }));

  const systemSetupTabs = [
    ['Environment Setup', 'environment-setup'],
    ['Generate Site Map', 'generate-site-map'],
    ['Analytic Script', 'analytic-script'],
    ['Currency Setup', 'currency-setup'],
    ['Languages', 'languages'],
    ['Clean Database', 'clean-database'],
  ];

  await page.goto(
    '/admin/business-settings/web-config/environment-setup'
  );

  for (const [label, suffix] of systemSetupTabs) {
    const tab = page.getByRole('link', {
      name: label,
      exact: true,
    });

    await expect(tab).toBeVisible();

    await tab.click();

    await expect(page).toHaveURL(
      new RegExp(
        '/admin/business-settings/web-config/' +
          suffix +
          '$'
      )
    );

    await expect(tab).toHaveAttribute(
      'aria-current',
      'page'
    );

    await expect(
      page.getByRole('link', {
        name: 'System Setup',
        exact: true,
      })
    ).toHaveClass(/is-active/);

    await expect(
      page.getByRole('heading', {
        name: 'System Setup',
        exact: true,
      })
    ).toBeVisible();

    if (suffix === 'analytic-script') {
      await expect(page.getByLabel('Google Analytics 4 ID')).toBeVisible();
    } else if (suffix === 'environment-setup') {
      await expect(page.getByRole('table', { name: 'Safe environment diagnostics' })).toBeVisible();
    } else {
      await expect(
        page.getByRole('heading', { name: 'Unavailable action' })
      ).toBeVisible();
    }
  }

  await page.reload();

  await expect(
    page.getByRole('link', {
      name: 'Clean Database',
      exact: true,
    })
  ).toHaveAttribute('aria-current', 'page');

  await page.goBack();

  await expect(page).toHaveURL(/\/languages$/);

  await expect(
    page.getByRole('link', {
      name: 'Languages',
      exact: true,
    })
  ).toHaveAttribute('aria-current', 'page');

  await page.goForward();

  await expect(page).toHaveURL(
    /\/clean-database$/
  );

  await expect(
    page.getByRole('link', {
      name: 'Clean Database',
      exact: true,
    })
  ).toHaveAttribute('aria-current', 'page');

  await page.screenshot({
    path: artifact('system-setup-tabs.png'),
  });

  expect(requests.every((url) => {
    const path = new URL(url).pathname;
    return path.startsWith('/api/admin/auth/') || path === '/api/settings/admin/system/analytics' || path === '/api/settings/admin/system/environment';
  })).toBe(true);
  expect(failures).toEqual([]);
});

test('Bulk Products downloads the protected CSV export with selected filters', async ({ page }) => {
  let requested;
  await page.route('**/api/products/admin/export**', async (route) => {
    requested = new URL(route.request().url());
    await route.fulfill({ status: 200, contentType: 'text/csv; charset=utf-8', body: '\uFEFFsku,name\r\nSYN-01,Synthetic Ring' });
  });
  await page.goto('/admin/bulk/list');
  await page.getByLabel('Product name or SKU').fill('Synthetic');
  await page.getByLabel('Status').selectOption('draft');
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe('products.csv');
  expect(requested.searchParams.get('q')).toBe('Synthetic');
  expect(requested.searchParams.get('status')).toBe('draft');
  await expect(page.getByRole('status')).toContainText('Product export downloaded');
});

test('Wishlist administration shows aggregate counts and submits supported filters', async ({ page }) => {
  const requests = [];
  await page.route('**/api/admin/commerce/wishlists**', async (route) => {
    const url = new URL(route.request().url());
    requests.push(url);
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
      success: true,
      data: [{ product: { _id: 'product-1', sku: 'SYN-01', name: 'Synthetic Ring' }, wishlistCount: 7, lastSavedAt: '2026-12-01T00:00:00.000Z' }],
      pagination: { total: 1, page: 1, limit: 25, pages: 1 },
    }) });
  });
  await page.goto('/admin/stock/product-in-wishlist');
  await expect(page.getByRole('cell', { name: 'Synthetic Ring' })).toBeVisible();
  await expect(page.getByRole('cell', { name: '7', exact: true })).toBeVisible();
  await page.getByLabel('Sort wishlist products').selectOption('recent');
  await expect.poll(() => requests.at(-1)?.searchParams.get('sort')).toBe('recent');
});

test('Deal management creates an inactive draft and keeps active records read only', async ({ page }) => {
  let deals = [{ _id: 'deal-active', status: 'active', displayOrder: 1, product: { _id: 'product-active', sku: 'SYN-A', name: 'Active Ring' }, __v: 0 }];
  let createPayload;
  await page.route('**/api/admin/commerce/deals', async (route) => {
    if (route.request().method() === 'POST') {
      createPayload = await route.request().postDataJSON();
      deals = [...deals, { _id: 'deal-draft', status: 'inactive', displayOrder: createPayload.displayOrder, product: { _id: createPayload.product, sku: 'SYN-01', name: 'Synthetic Ring' }, __v: 0 }];
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: deals }) });
  });
  await page.route('**/api/products/admin/list**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
    success: true,
    data: [{ _id: 'product-1', sku: 'SYN-01', name: 'Synthetic Ring' }],
    pagination: { total: 1, page: 1, limit: 100, pages: 1 },
  }) }));
  await page.goto('/admin/deal/day');
  await expect(page.getByRole('button', { name: 'Read only' })).toBeDisabled();
  await page.getByLabel('Verified published product').selectOption('product-1');
  await page.getByRole('button', { name: 'Create inactive draft' }).click();
  await expect.poll(() => createPayload).toEqual({ product: 'product-1', displayOrder: 0 });
  await expect(page.getByRole('cell', { name: 'Inactive draft' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit draft' })).toBeEnabled();
});

test('Admin Profile edits only the current staff member through the protected profile API', async ({ page }) => {
  let profile = { id: 'staff-1', name: 'Fixture Admin', email: 'admin@example.test', phone: '', isSuperAdmin: true, mustChangePassword: false, permissions: [], __v: 2 };
  let profilePayload;
  await page.route('**/api/admin/auth/me', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: profile }) }));
  await page.route('**/api/admin/auth/profile', async (route) => {
    profilePayload = await route.request().postDataJSON();
    profile = { ...profile, name: profilePayload.name, phone: profilePayload.phone || '', __v: profile.__v + 1 };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: profile }) });
  });
  await page.goto('/admin/profile');
  await page.getByLabel('Full name').fill('Updated Fixture Admin');
  await page.getByLabel('Phone').fill('9876543210');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByRole('status')).toContainText('Your profile was updated');
  expect(profilePayload).toEqual({ name: 'Updated Fixture Admin', phone: '9876543210', __v: 2 });
  await expect(page.getByLabel('Email address')).toHaveValue('admin@example.test');
  await expect(page.getByLabel('Email address')).toBeDisabled();
});

test('Environment and provider setup display allowlisted read-only data only', async ({ page }) => {
  await page.route('**/api/settings/admin/system/environment', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
    success: true, data: { NODE_ENV: 'test', PORT: 5000, USER_SITE_URL: 'http://127.0.0.1:5173', ADMIN_PANEL_URL: 'http://127.0.0.1:5174' },
  }) }));
  await page.route('**/api/settings/admin/integrations/status', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
    success: true, data: { providers: [{ provider: 'sms_twilio', category: 'sms', configured: false, active: false, mode: 'test' }] },
  }) }));
  await page.goto('/admin/business-settings/web-config/environment-setup');
  await expect(page.getByRole('cell', { name: 'test', exact: true })).toBeVisible();
  await page.goto('/admin/business-settings/sms-module');
  await expect(page.getByRole('cell', { name: 'sms_twilio' })).toBeVisible();
  await expect(page.getByText('Not configured')).toBeVisible();
  await expect(page.getByText(/Credentials, connection tests, and live integrations are unavailable/)).toBeVisible();
});
