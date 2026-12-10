# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests\foundation.spec.mjs >> starts, redirects and registers every mapped and proposed route
- Location: tests\foundation.spec.mjs:87:1

# Error details

```
Error: page.goto: Target page, context or browser has been closed
```

# Test source

```ts
  1   | 
  2   | import { expect, test } from '@playwright/test';
  3   | import { fileURLToPath } from 'node:url';
  4   | import { mkdir, writeFile } from 'node:fs/promises';
  5   | import { routes } from '../src/routes/catalog.js';
  6   | import { createAdminApi } from '../src/api/client.js';
  7   | 
  8   | // Test artifact location
  9   | const artifact = (name) =>
  10  |   fileURLToPath(
  11  |     new URL(
  12  |       '../../coverage/admin-phase4-2/' + name,
  13  |       import.meta.url
  14  |     )
  15  |   );
  16  | 
  17  | // Prevent requests to the actual backend and external services
  18  | test.beforeEach(async ({ page, baseURL }) => {
  19  |   await page.context().route('**/*', async (route) => {
  20  |     const url = new URL(route.request().url());
  21  | 
  22  |     if (url.pathname === '/api/admin/dashboard/analytics') {
  23  |       const dashboardPageUrl = route.request().frame().url();
  24  |       if (dashboardPageUrl.includes('dashboardFail=1')) {
  25  |         return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'ANALYTICS_UNAVAILABLE', message: 'Temporary failure' } }) });
  26  |       }
  27  |       if (dashboardPageUrl.includes('dashboardDenied=1')) {
  28  |         return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'FORBIDDEN', message: 'Permission denied' } }) });
  29  |       }
  30  |       if (dashboardPageUrl.includes('dashboardDelay=1')) await new Promise((resolve) => setTimeout(resolve, 350));
  31  |       const metrics = {
  32  |         totalSale: { availability: 'unavailable', value: null, reason: 'financial_rules_deferred' },
  33  |         totalProducts: { availability: 'available', value: 18 },
  34  |         totalCustomers: { availability: 'available', value: 3 },
  35  |         orders: { pending: { availability: 'available', value: 1 }, confirmed: { availability: 'available', value: 2 }, processing: { availability: 'available', value: 0 }, delivered: { availability: 'available', value: 4 } },
  36  |       };
  37  |       return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { asOf: new Date().toISOString(), period: { kind: 'all_time_snapshot' }, metrics } }) });
  38  |     }
  39  |     if (url.pathname === '/api/settings/admin/system/analytics') {
  40  |       return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { __v: 0, analytics: { enabled: false, consentRequired: true } } }) });
  41  |     }
  42  |     if (url.pathname === '/api/settings/admin/system/environment') {
  43  |       return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { NODE_ENV: 'test', PORT: 5000, USER_SITE_URL: '', ADMIN_PANEL_URL: '', DEV_PREVIEW_DRAFTS: false, UPLOAD_MAX_IMAGE_MB: 5, UPLOAD_MAX_VIDEO_MB: 50 } }) });
  44  |     }
  45  |     if (url.pathname === '/api/settings/admin/integrations/status') {
  46  |       return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { providers: [] } }) });
  47  |     }
  48  |     if (url.pathname === '/api/admin/commerce/wishlists') {
  49  |       return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [], pagination: { total: 0, page: 1, limit: 25, pages: 0 } }) });
  50  |     }
  51  |     if (url.pathname === '/api/admin/commerce/deals') {
  52  |       return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
  53  |     }
  54  |     if (url.pathname === '/api/products/admin/list') {
  55  |       return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [], pagination: { total: 0, page: 1, limit: 20, pages: 0 } }) });
  56  |     }
  57  |     if (url.pathname === '/api/categories/admin/list') {
  58  |       return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
  59  |         success: true,
  60  |         data: [{ _id: 'fixture-category', name: 'Rings', slug: 'rings', thumbImage: null, showOnHome: true, displayOrder: 0, status: 'active', __v: 0 }],
  61  |         pagination: { total: 1, page: Number(url.searchParams.get('page') || 1), limit: Number(url.searchParams.get('limit') || 20), pages: 1 },
  62  |       }) });
  63  |     }
  64  |     if (url.pathname.startsWith('/api/categories/admin/')) {
  65  |       return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
  66  |         success: true, data: { _id: 'fixture-category', name: 'Rings', slug: 'rings', thumbImage: null, showOnHome: true, displayOrder: 0, status: 'active', __v: 0 },
  67  |       }) });
  68  |     }
  69  |     if (url.pathname.startsWith('/api/admin/auth/')) {
  70  |       const profile = { id: 'fixture-staff', name: 'Fixture Admin', email: 'admin@example.test', isSuperAdmin: true, permissions: [] };
  71  |       const data = url.pathname.endsWith('/me') ? profile
  72  |         : url.pathname.endsWith('/login') ? { staff: profile }
  73  |           : url.pathname.includes('/csrf') ? { csrfToken: 'synthetic-csrf-token' }
  74  |             : url.pathname.endsWith('/logout') ? { loggedOut: true }
  75  |               : { refreshed: true };
  76  |       return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
  77  |     }
  78  | 
  79  |     return url.origin === baseURL &&
  80  |       !url.pathname.startsWith('/api/')
  81  |       ? route.continue()
  82  |       : route.abort();
  83  |   });
  84  | });
  85  | 
  86  | // TEST 1 — Verify all registered routes
  87  | test('starts, redirects and registers every mapped and proposed route', async ({ page }) => {
  88  |   test.setTimeout(120000);
  89  |   const failures = [];
  90  | 
  91  |   page.on('pageerror', (error) =>
  92  |     failures.push(error.message)
  93  |   );
  94  | 
> 95  |   await page.goto('/');
      |              ^ Error: page.goto: Target page, context or browser has been closed
  96  | 
  97  |   await expect(page).toHaveURL(/\/admin$/);
  98  | 
  99  |   expect(routes).toHaveLength(44);
  100 | 
  101 |   expect(
  102 |     new Set(routes.map(({ path }) => path)).size
  103 |   ).toBe(44);
  104 | 
  105 |   for (const { path, title } of routes) {
  106 |     await page.goto(path, { waitUntil: 'domcontentloaded' });
  107 | 
  108 |     if (path === '/admin/auth/login') {
  109 |       await expect(page).toHaveURL(/\/admin$/);
  110 |     } else {
  111 |       await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  112 |     }
  113 |   }
  114 | 
  115 |   await page.goto('/admin/missing');
  116 | 
  117 |   await expect(
  118 |     page.getByRole('heading', {
  119 |       name: 'Page not found',
  120 |     })
  121 |   ).toBeVisible();
  122 | 
  123 |   expect(failures).toEqual([]);
  124 | });
  125 | 
  126 | test('renders responsive staff login and accepts the isolated fixture session', async ({ page }) => {
  127 |   let authenticated = false;
  128 |   const runtimeErrors = [];
  129 |   page.on('pageerror', (error) => runtimeErrors.push(error.message));
  130 |   await page.route('**/api/admin/auth/**', async (route) => {
  131 |     const path = new URL(route.request().url()).pathname;
  132 |     if (path.endsWith('/me') && !authenticated) {
  133 |       return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Sign in required' } }) });
  134 |     }
  135 |     if (path.endsWith('/csrf/refresh') && !authenticated) {
  136 |       return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Sign in required' } }) });
  137 |     }
  138 |     if (path.endsWith('/login')) authenticated = true;
  139 |     return route.fallback();
  140 |   });
  141 |   await page.setViewportSize({ width: 1875, height: 841 });
  142 |   await page.goto('/admin/auth/login');
  143 |   await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  144 |   await expect(page.locator('.sidebar')).toHaveCount(0);
  145 |   const screenshotDir = fileURLToPath(new URL('../../coverage/phase4-3/', import.meta.url));
  146 |   await mkdir(screenshotDir, { recursive: true });
  147 |   await page.screenshot({ path: screenshotDir + '/admin-login-desktop.png', fullPage: true });
  148 |   await page.setViewportSize({ width: 390, height: 844 });
  149 |   await expect(page.locator('.login-card')).toBeVisible();
  150 |   await page.screenshot({ path: screenshotDir + '/admin-login-mobile.png', fullPage: true });
  151 |   await page.getByLabel('Email address').fill('admin@example.test');
  152 |   await page.getByRole('textbox', { name: 'Password' }).fill('SyntheticPass123!');
  153 |   await page.getByRole('button', { name: 'Sign in' }).click();
  154 |   await expect(page).toHaveURL(/\/admin$/);
  155 |   await page.setViewportSize({ width: 1875, height: 841 });
  156 |   await expect(page.locator('.sidebar')).toBeVisible();
  157 |   expect(runtimeErrors).toEqual([]);
  158 | });
  159 | 
  160 | test('denies a direct Admin route when the fixture role lacks its permission', async ({ page }) => {
  161 |   await page.route('**/api/admin/auth/me', (route) => route.fulfill({
  162 |     status: 200, contentType: 'application/json',
  163 |     body: JSON.stringify({ success: true, data: { id: 'limited-staff', name: 'Limited Staff', email: 'limited@example.test', isSuperAdmin: false, permissions: ['dashboard.view'] } }),
  164 |   }));
  165 |   await page.goto('/admin/category/view');
  166 |   await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  167 |   await expect(page.getByRole('link', { name: 'Categories' })).toHaveCount(0);
  168 | });
  169 | 
  170 | test('Category Setup keeps view-only roles away from category mutations', async ({ page }) => {
  171 |   await page.route('**/api/admin/auth/me', (route) => route.fulfill({
  172 |     status: 200, contentType: 'application/json',
  173 |     body: JSON.stringify({ success: true, data: { id: 'category-viewer', name: 'Category Viewer', email: 'viewer@example.test', isSuperAdmin: false, permissions: ['category.view'] } }),
  174 |   }));
  175 |   await page.goto('/admin/category/view');
  176 |   await expect(page.getByRole('heading', { name: 'Category Setup' })).toBeVisible();
  177 |   await expect(page.getByRole('heading', { name: 'Category List (1)' })).toBeVisible();
  178 |   await expect(page.getByRole('status').filter({ hasText: 'cannot create or edit' })).toBeVisible();
  179 |   await expect(page.getByLabel('Category Name* (EN)')).toHaveCount(0);
  180 |   await expect(page.getByRole('switch')).toHaveCount(0);
  181 |   await expect(page.getByRole('button', { name: /^(Edit|Delete) / })).toHaveCount(0);
  182 | });
  183 | 
  184 | test('Category Setup retries list errors and redirects to login after session expiry', async ({ page }) => {
  185 |   let mode = 'unavailable';
  186 |   await page.route('**/api/categories/admin/list**', (route) => {
  187 |     if (mode === 'unavailable') return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'UNAVAILABLE', message: 'Temporary failure' } }) });
  188 |     if (mode === 'expired') return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Session expired' } }) });
  189 |     return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [], pagination: { total: 0, page: 1, limit: 20, pages: 0 } }) });
  190 |   });
  191 |   await page.route('**/api/admin/auth/refresh', (route) => route.fulfill({
  192 |     status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Session expired' } }),
  193 |   }));
  194 |   await page.goto('/admin/category/view');
  195 |   await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
```