import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useRoles } from '../hooks/useRoles';
import ProtectedRoute from './ProtectedRoute';
import AppLayout from '../layouts/AppLayout';

import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import ProductionDashboardPage from '../pages/ProductionDashboardPage';
import CutFormPage from '../pages/CutFormPage';
import ProcessFormPage from '../pages/ProcessFormPage';
import KcsFormPage from '../pages/KcsFormPage';
import FinishingFormPage from '../pages/FinishingFormPage';
import WorkerReportListPage from '../pages/WorkerReportListPage';
import ExceptionFormsPage from '../pages/ExceptionFormsPage';
import InventoryDashboardPage from '../pages/InventoryDashboardPage';
import InventoryReceiptCreatePage from '../pages/InventoryReceiptCreatePage';
import InventoryReceiptHistoryPage from '../pages/InventoryReceiptHistoryPage';
import InventoryIssueHistoryPage from '../pages/InventoryIssueHistoryPage';
import AccountingDashboardPage from '../pages/AccountingDashboardPage';
import AccountingExportPage from '../pages/AccountingExportPage';
import AccountingPricePage from '../pages/AccountingPricePage';
import AccountingTeamRevenuePage from '../pages/AccountingTeamRevenuePage';
import ConfigManagementPage from '../pages/ConfigManagementPage';
import AccountManagementPage from '../pages/AccountManagementPage';
import ChangePasswordPage from '../pages/ChangePasswordPage';
import NotFoundPage from '../pages/NotFoundPage';

/**
 * Smart landing redirector based on user role
 */
function HomeRedirect() {
  const { hasAnyRole } = useRoles();

  if (hasAnyRole(['PREMIUM', 'QUAN_LY'])) {
    return <Navigate to="/dashboard" replace />;
  }

  if (hasAnyRole(['KE_TOAN'])) {
    return <Navigate to="/accounting" replace />;
  }

  if (hasAnyRole(['KHO'])) {
    return <Navigate to="/inventory" replace />;
  }

  if (hasAnyRole(['NHA_CAT'])) {
    return <Navigate to="/working/to-cat" replace />;
  }

  if (hasAnyRole(['BASIC'])) {
    return <Navigate to="/working/san-xuat" replace />;
  }

  if (hasAnyRole(['KCS'])) {
    return <Navigate to="/working/kcs" replace />;
  }

  if (hasAnyRole(['HOAN_THIEN'])) {
    return <Navigate to="/working/hoan-thien" replace />;
  }

  // Safe fallback for any unknown or unassigned role
  return <Navigate to="/dashboard" replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Protected Routes inside AppLayout */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<HomeRedirect />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'KE_TOAN']}>
              <ProductionDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/working"
          element={<HomeRedirect />}
        />
        <Route
          path="/working/to-cat"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'NHA_CAT']}>
              <CutFormPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/working/to-cat/danh-sach"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'NHA_CAT']}>
              <WorkerReportListPage reportType="cut" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/working/san-xuat"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'BASIC']}>
              <ProcessFormPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/working/san-xuat/danh-sach"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'BASIC']}>
              <WorkerReportListPage reportType="process" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/working/kcs"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'KCS']}>
              <KcsFormPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/working/kcs/danh-sach"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'KCS']}>
              <WorkerReportListPage reportType="kcs" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/working/hoan-thien"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'HOAN_THIEN']}>
              <FinishingFormPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/working/hoan-thien/danh-sach"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'HOAN_THIEN']}>
              <WorkerReportListPage reportType="finishing" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/working/ngoai-le"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'HOAN_THIEN']}>
              <ExceptionFormsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventory"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'KE_TOAN', 'KHO']}>
              <InventoryDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventory/nhap"
          element={
            <ProtectedRoute allowedRoles={['QUAN_LY', 'KHO']}>
              <InventoryReceiptCreatePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventory/lich-su-nhap"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'KE_TOAN', 'KHO']}>
              <InventoryReceiptHistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventory/lich-su-xuat"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'KE_TOAN', 'KHO']}>
              <InventoryIssueHistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/accounting"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'KE_TOAN']}>
              <AccountingDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/accounting/xuat-hang"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'KE_TOAN']}>
              <AccountingExportPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/accounting/don-gia"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'KE_TOAN']}>
              <AccountingPricePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/accounting/bao-cao-to-xuong"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'KE_TOAN']}>
              <AccountingTeamRevenuePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/config"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'KE_TOAN']}>
              <ConfigManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/manage-accounts"
          element={
            <ProtectedRoute allowedRoles={['PREMIUM']}>
              <AccountManagementPage />
            </ProtectedRoute>
          }
        />
        <Route path="/change-password" element={<ChangePasswordPage />} />
      </Route>

      {/* 404 Route */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default AppRoutes;
