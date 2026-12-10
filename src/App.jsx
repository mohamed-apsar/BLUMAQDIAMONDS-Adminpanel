
import { Navigate, Route, Routes } from 'react-router-dom';

import { AdminLayout } from './layouts/AdminLayout.jsx';
import { AuthProvider, ProtectedRoute } from './auth/AuthContext.jsx';
import { localAdminBypass } from './auth/auth-context.js';
import { AdminLogin } from './pages/AdminLogin.jsx';
import { CategoryManagementPage } from './pages/CategoryManagementPage.jsx';
import { MediaManagementPage } from './pages/MediaManagementPage.jsx';
import { ProductManagementPage, ProductFormPage, ProductDetailsPage } from './pages/ProductManagementPage.jsx';
import { RateManagementPage } from './pages/RateManagementPage.jsx';
import { CommerceManagementPage } from './pages/CommerceManagementPage.jsx';
import { ContentManagementPage } from './pages/ContentManagementPage.jsx';
import { BusinessSettingsPage } from './pages/BusinessSettingsPage.jsx';
import { EditorialManagementPage } from './pages/EditorialManagementPage.jsx';
import { CouponManagementPage } from './pages/CouponManagementPage.jsx';
import { EnquiryManagementPage } from './pages/EnquiryManagementPage.jsx';
import { EmployeeRoleManagementPage } from './pages/EmployeeRoleManagementPage.jsx';
import { AdminPasswordChangePage } from './pages/AdminPasswordChangePage.jsx';
import {
  AdminProfilePage,
  BulkProductsPage,
  DealManagementPage,
  DeferredSystemSetupPage,
  EnvironmentDiagnosticsPage,
  IntegrationStatusPage,
  WishlistManagementPage,
} from './pages/AdministrationUtilityPages.jsx';

import {
  Dashboard,
  PendingPage,
} from './pages/FoundationPages.jsx';

import { requiredPermission, routes } from './routes/catalog.js';

export default function App() {
  return <AuthProvider><Routes>
      <Route
        path="/"
        element={<Navigate to="/admin" replace />}
      />

      <Route
        path="/login"
        element={
          <Navigate to={localAdminBypass ? '/admin' : '/admin/auth/login'} replace />
        }
      />

      <Route path="/admin/auth/login" element={localAdminBypass ? <Navigate to="/admin" replace /> : <AdminLogin />} />

      <Route element={<AdminLayout />}>
        <Route path="/admin/change-password" element={<ProtectedRoute><AdminPasswordChangePage /></ProtectedRoute>} />
        {routes.filter((page) => page.path !== '/admin/auth/login').map((page) => (
          <Route
            key={page.path}
            path={page.path}
            element={<ProtectedRoute permission={requiredPermission(page.path)}>{
              page.path === '/admin'
                ? <Dashboard />
                : page.path === '/admin/category/view'
                  ? <CategoryManagementPage />
                : page.path === '/admin/media'
                  ? <MediaManagementPage />
                : page.path === '/admin/product/list/in_house'
                  ? <ProductManagementPage />
                : page.path === '/admin/product/add-new' || page.path === '/admin/product/edit/:id'
                  ? <ProductFormPage />
                : page.path === '/admin/product/detail/:id'
                  ? <ProductDetailsPage />
                : page.path === '/admin/rates'
                  ? <RateManagementPage />
                : page.path === '/admin/bulk/list'
                  ? <BulkProductsPage />
                : page.path === '/admin/stock/product-in-wishlist'
                  ? <WishlistManagementPage />
                : page.path === '/admin/deal/day'
                  ? <DealManagementPage />
                : page.path === '/admin/profile'
                  ? <AdminProfilePage />
                : page.path === '/admin/customer/list' || page.path === '/admin/orders/list/all'
                  ? <CommerceManagementPage />
                : page.path.startsWith('/admin/coupon/')
                  ? <CouponManagementPage />
                : page.path === '/admin/enquiry' || page.path === '/admin/product/product-enquiry'
                  ? <EnquiryManagementPage />
                : page.path === '/admin/employee/list' || page.path === '/admin/employee/add-new' || page.path === '/admin/custom-role/create'
                  ? <EmployeeRoleManagementPage />
                : page.path === '/admin/banner/list' || page.path === '/admin/business-settings/announcement'
                  ? <ContentManagementPage />
                : page.path.startsWith('/admin/business-settings/') && (page.path.endsWith('/web-config') || page.path.endsWith('/social-media') || page.path.endsWith('/analytic-script'))
                  ? <BusinessSettingsPage />
                : page.path === '/admin/business-settings/web-config/environment-setup'
                  ? <EnvironmentDiagnosticsPage />
                : /\/business-settings\/(sms-module|mail-config|payment-methods|recaptcha|google-map-apis|push-notification-setup|social-media-login)$/.test(page.path)
                  ? <IntegrationStatusPage />
                : /\/business-settings\/web-config\/(generate-site-map|currency-setup|languages|clean-database)$/.test(page.path)
                  ? <DeferredSystemSetupPage />
                : page.path === '/admin/blog/list' || page.path === '/admin/blog_category/list' || (page.path.startsWith('/admin/business-settings/') && /terms-condition|privacy-policy|shipping-and-return|csr-policy/.test(page.path))
                  ? <EditorialManagementPage />
                : <PendingPage page={page} />
            }</ProtectedRoute>}
          />
        ))}

        <Route
          path="*"
          element={<ProtectedRoute>{
            <PendingPage
              page={{ title: 'Page not found' }}
              missing={true}
            />
          }</ProtectedRoute>}
        />
      </Route>
  </Routes></AuthProvider>;
}
