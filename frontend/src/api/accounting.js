/**
 * Accounting API Service
 * Handles communication with Accounting REST endpoints:
 * - GET /api/v1/accounting/dashboard/?ma_hang=...
 * - POST /api/v1/accounting/payments/
 * - DELETE /api/v1/accounting/payments/{id}/
 * - GET /api/v1/working/config/products/
 */

import apiClient, { fetchAllPages, downloadBlob } from './client';

/**
 * Fetch Accounting Dashboard data (rows, kpi, payments_by_pc)
 * @param {string} maHang - Optional product name filter
 * @returns {Promise<{ rows: Array, kpi: Object, payments_by_pc: Object }>}
 */
export async function getAccountingDashboard(maHang = '') {
  const query = maHang ? `?ma_hang=${encodeURIComponent(maHang)}` : '';
  return apiClient(`/accounting/dashboard/${query}`);
}

/**
 * Create a new payment record
 * @param {Object} payload
 * @param {string} payload.ngay_thanh_toan - Date string YYYY-MM-DD
 * @param {number} payload.product_color - ProductColor ID
 * @param {number} payload.so_tien - Amount in VNĐ
 * @param {string} [payload.ghi_chu] - Optional note
 * @returns {Promise<Object>} Created PaymentReport record
 */
export async function createPayment({ ngay_thanh_toan, product_color, so_tien, ghi_chu = '' }) {
  return apiClient('/accounting/payments/', {
    method: 'POST',
    body: {
      ngay_thanh_toan,
      product_color,
      so_tien,
      ghi_chu,
    },
  });
}

/**
 * Delete a payment record by ID
 * @param {number} paymentId
 * @returns {Promise<void>}
 */
export async function deletePayment(paymentId) {
  return apiClient(`/accounting/payments/${paymentId}/`, {
    method: 'DELETE',
  });
}

/**
 * Fetch list of all products for the filter dropdown
 * @returns {Promise<Array<{ id: number, name: string }>>}
 */
export async function getProductOptions() {
  return fetchAllPages('/working/config/products/');
}

function buildQueryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      query.append(key, value);
    }
  });
  const str = query.toString();
  return str ? `?${str}` : '';
}

/**
 * Fetch all ProductPrice rows (spanning all pages)
 * @returns {Promise<Array<Object>>}
 */
export async function getPrices() {
  return fetchAllPages('/accounting/prices/');
}

/**
 * Update unit price and CM price for a ProductPrice row
 * @param {number} id
 * @param {Object} data - { don_gia, gia_cm }
 * @returns {Promise<Object>}
 */
export async function updatePrice(id, { don_gia, gia_cm }) {
  return apiClient(`/accounting/prices/${id}/`, {
    method: 'PATCH',
    body: { don_gia, gia_cm },
  });
}

/**
 * Fetch ExportReport list (paginated or all pages when params.all === true)
 * @param {Object} [params={}]
 */
export async function getExports(params = {}) {
  const { all, ...queryParams } = params;
  const qs = buildQueryString(queryParams);
  if (all) {
    return fetchAllPages(`/accounting/exports/${qs}`);
  }
  return apiClient(`/accounting/exports/${qs}`);
}

/**
 * Create ExportReport
 * @param {Object} data - { ngay_xuat, ma_hang, mau, so_luong_xuat, don_gia?, ghi_chu? }
 */
export async function createExport(data) {
  return apiClient('/accounting/exports/', {
    method: 'POST',
    body: data,
  });
}

/**
 * Update ExportReport
 * @param {number} id
 * @param {Object} data - { ngay_xuat?, so_luong_xuat?, don_gia?, ghi_chu? }
 */
export async function updateExport(id, data) {
  return apiClient(`/accounting/exports/${id}/`, {
    method: 'PATCH',
    body: data,
  });
}

/**
 * Delete ExportReport
 * @param {number} id
 */
export async function deleteExport(id) {
  return apiClient(`/accounting/exports/${id}/`, {
    method: 'DELETE',
  });
}

/**
 * Fetch Team Revenue Report data
 * @param {Object} [params={}] - { tu_ngay?, den_ngay?, thang?, xuong?, to?, ma_hang?, allTime? }
 */
export async function getTeamRevenue(params = {}) {
  const { allTime, ...rest } = params;
  const qs = buildQueryString(rest);
  if (allTime) {
    // Passing an explicit empty tu_ngay signals Accounting/services.py to return all-time records
    const prefix = qs ? `${qs}&tu_ngay=` : '?tu_ngay=';
    return apiClient(`/accounting/team-revenue/${prefix}`);
  }
  return apiClient(`/accounting/team-revenue/${qs}`);
}

/**
 * Download Accounting Dashboard Excel (3 sheets) using JWT auth
 */
export async function exportAccountingDashboardExcel() {
  return downloadBlob('/accounting/exports/dashboard-excel/', 'BaoCaoKeToan_XuatHang.xlsx');
}
