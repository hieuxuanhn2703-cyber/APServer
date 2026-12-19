/**
 * Inventory API Service
 * Handles communication with Inventory REST endpoints:
 * - GET /api/v1/inventory/summary/?ma_hang=...&mau=...&ten_vat_tu=...&don_vi=...
 * - POST /api/v1/inventory/issues/
 * - GET /api/v1/inventory/receipts/
 */

import apiClient, { buildQueryString } from './client';

/**
 * Fetch computed inventory stock summary
 * @param {Object} [filters={}] - Optional filters (ma_hang, mau, ten_vat_tu, don_vi)
 * @returns {Promise<Array<Object>>}
 */
export async function getInventorySummary(filters = {}) {
  const qs = buildQueryString({
    ma_hang: filters.ma_hang,
    mau: filters.mau,
    ten_vat_tu: filters.ten_vat_tu,
    don_vi: filters.don_vi,
  });
  return apiClient(`/inventory/summary/${qs}`);
}

export async function getInventorySummaryFilterOptions(filters = {}) {
  const qs = buildQueryString({
    ma_hang: filters.ma_hang,
    mau: filters.mau,
    ten_vat_tu: filters.ten_vat_tu,
    don_vi: filters.don_vi,
  });
  return apiClient(`/inventory/summary/filter-options/${qs}`);
}

/**
 * Create a new material issue record (quick issue)
 * @param {Object} payload
 * @param {string} payload.ma_hang
 * @param {string} payload.mau
 * @param {string} payload.ten_vat_tu
 * @param {string} [payload.don_vi='m']
 * @param {string} payload.ngay_xuat - YYYY-MM-DD
 * @param {number} payload.so_luong_kien
 * @param {number} payload.so_luong
 * @param {string} payload.nguoi_nhan
 * @param {number} [payload.receipt] - Optional receipt ID
 * @returns {Promise<Object>} Created MaterialIssue record
 */
export async function createMaterialIssue(payload) {
  return apiClient('/inventory/issues/', {
    method: 'POST',
    body: {
      ma_hang: payload.ma_hang,
      mau: payload.mau,
      ten_vat_tu: payload.ten_vat_tu,
      don_vi: payload.don_vi || 'm',
      ngay_xuat: payload.ngay_xuat,
      so_luong_kien: payload.so_luong_kien,
      so_luong: payload.so_luong,
      nguoi_nhan: payload.nguoi_nhan,
      receipt: payload.receipt || null,
    },
  });
}

export async function getReceipts(params = {}) {
  return apiClient(`/inventory/receipts/${buildQueryString(params)}`);
}

export async function getReceiptFilterOptions(params = {}) {
  return apiClient(`/inventory/receipts/filter-options/${buildQueryString(params)}`);
}

export async function createReceipt(payload) {
  return apiClient('/inventory/receipts/', {
    method: 'POST',
    body: payload,
  });
}

export async function updateReceipt(id, payload) {
  return apiClient(`/inventory/receipts/${id}/`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function deleteReceipt(id) {
  return apiClient(`/inventory/receipts/${id}/`, {
    method: 'DELETE',
  });
}

export async function getIssues(params = {}) {
  return apiClient(`/inventory/issues/${buildQueryString(params)}`);
}

export async function getIssueFilterOptions(params = {}) {
  return apiClient(`/inventory/issues/filter-options/${buildQueryString(params)}`);
}

export async function updateIssue(id, payload) {
  return apiClient(`/inventory/issues/${id}/`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function deleteIssue(id) {
  return apiClient(`/inventory/issues/${id}/`, {
    method: 'DELETE',
  });
}

export const inventoryApi = {
  getSummary: getInventorySummary,
  createIssue: createMaterialIssue,
  getReceipts,
  createReceipt,
  updateReceipt,
  deleteReceipt,
  getIssues,
  updateIssue,
  deleteIssue,
};

export default inventoryApi;
