/**
 * Working & Production Dashboard API Service
 * Handles communication with Working / Production REST endpoints:
 * - Dashboards:
 *   - GET /api/v1/working/dashboards/tracking/
 *   - GET /api/v1/working/dashboards/cut/
 *   - GET /api/v1/working/dashboards/process/
 *   - GET /api/v1/working/dashboards/kcs/
 *   - GET /api/v1/working/dashboards/finishing/
 * - Activity Reports (with ?with_totals=true):
 *   - GET /api/v1/working/reports/cut/
 *   - GET /api/v1/working/reports/process/
 *   - GET /api/v1/working/reports/kcs/
 *   - GET /api/v1/working/reports/finishing/
 * - Config:
 *   - GET /api/v1/working/config/products/
 */

import apiClient, { fetchAllPages, downloadBlob, buildQueryString } from './client';

/**
 * Fetch Order Tracking Matrix data
 * @param {Object} [filters={}] - Optional filters: ma_hang, mau
 * @returns {Promise<Array<Object>>}
 */
export async function getTrackingDashboard(filters = {}) {
  const qs = buildQueryString({
    ma_hang: filters.ma_hang,
    mau: filters.mau,
  });
  return apiClient(`/working/dashboards/tracking/${qs}`);
}

/**
 * Fetch Cut Dashboard Summary
 * @param {Object} [filters={}] - Optional filters: start_date, end_date, ma_hang, mau
 * @returns {Promise<Array<Object>>}
 */
export async function getCutDashboard(filters = {}) {
  const qs = buildQueryString(filters);
  return apiClient(`/working/dashboards/cut/${qs}`);
}

/**
 * Fetch Process (Sewing) Dashboard Summary
 * @param {Object} [filters={}] - Optional filters: start_date, end_date, ma_hang, mau
 * @returns {Promise<Array<Object>>}
 */
export async function getProcessDashboard(filters = {}) {
  const qs = buildQueryString(filters);
  return apiClient(`/working/dashboards/process/${qs}`);
}

/**
 * Fetch KCS Dashboard Summary
 * @param {Object} [filters={}] - Optional filters: start_date, end_date, ma_hang, mau
 * @returns {Promise<Array<Object>>}
 */
export async function getKcsDashboard(filters = {}) {
  const qs = buildQueryString(filters);
  return apiClient(`/working/dashboards/kcs/${qs}`);
}

/**
 * Fetch Finishing Dashboard Summary
 * @param {Object} [filters={}] - Optional filters: start_date, end_date, ma_hang, mau
 * @returns {Promise<Array<Object>>}
 */
export async function getFinishingDashboard(filters = {}) {
  const qs = buildQueryString(filters);
  return apiClient(`/working/dashboards/finishing/${qs}`);
}

/**
 * Fetch Cut activity reports (paginated, with cumulative totals)
 * @param {Object} [params={}]
 * @returns {Promise<{ count: number, next: string|null, previous: string|null, results: Array<Object> }>}
 */
export async function getCutReports(params = {}) {
  const qs = buildQueryString({ with_totals: true, ...params });
  return apiClient(`/working/reports/cut/${qs}`);
}

/**
 * Fetch Process activity reports (paginated, with cumulative totals)
 * @param {Object} [params={}]
 * @returns {Promise<{ count: number, next: string|null, previous: string|null, results: Array<Object> }>}
 */
export async function getProcessReports(params = {}) {
  const qs = buildQueryString({ with_totals: true, ...params });
  return apiClient(`/working/reports/process/${qs}`);
}

/**
 * Fetch KCS activity reports (paginated, with cumulative totals)
 * @param {Object} [params={}]
 * @returns {Promise<{ count: number, next: string|null, previous: string|null, results: Array<Object> }>}
 */
export async function getKcsReports(params = {}) {
  const qs = buildQueryString({ with_totals: true, ...params });
  return apiClient(`/working/reports/kcs/${qs}`);
}

/**
 * Fetch Finishing activity reports (paginated, with cumulative totals)
 * @param {Object} [params={}]
 * @returns {Promise<{ count: number, next: string|null, previous: string|null, results: Array<Object> }>}
 */
export async function getFinishingReports(params = {}) {
  const qs = buildQueryString({ with_totals: true, ...params });
  return apiClient(`/working/reports/finishing/${qs}`);
}

/**
 * Fetch product catalog with associated colors
 * @returns {Promise<Array<Object>>}
 */
export async function getProductsConfig() {
  return fetchAllPages('/working/config/products/');
}

/**
 * Fetch unified Product -> Colors cascade mapping
 * @returns {Promise<{ cascade: Object, products: Array<Object> }>}
 */
export async function getCascadeConfig() {
  return apiClient('/working/config/cascade/');
}

/**
 * Submit new Cut Report
 * @param {Object} data - { ngay_lam_viec, ma_hang, mau, size?, cat_chinh, cat_lot, cat_mex, cat_bong }
 * @returns {Promise<Object>}
 */
export async function createCutReport(data) {
  return apiClient('/working/reports/cut/', {
    method: 'POST',
    body: data,
  });
}

/**
 * Submit new Process (Sewing) Report
 * @param {Object} data - { ngay_lam_viec, xuong, to, so_luong_ld?, ma_hang, mau, size, nhan_btp..nhap_hoan_thien }
 * @returns {Promise<Object>}
 */
export async function createProcessReport(data) {
  return apiClient('/working/reports/process/', {
    method: 'POST',
    body: data,
  });
}

/**
 * Submit new KCS Report
 * @param {Object} data - { ngay_lam_viec, xuong, to, ma_hang, mau, size?, qua_tay, dat, loi, tong_dat }
 * @returns {Promise<Object>}
 */
export async function createKcsReport(data) {
  return apiClient('/working/reports/kcs/', {
    method: 'POST',
    body: data,
  });
}

/**
 * Submit new Finishing Report
 * @param {Object} data - { ngay_lam_viec, ma_hang, mau, size?, the_bai, gap_hang, treo_dong_thung }
 * @returns {Promise<Object>}
 */
export async function createFinishingReport(data) {
  return apiClient('/working/reports/finishing/', {
    method: 'POST',
    body: data,
  });
}

/**
 * Submit new Defect Return Ticket (Hoan Thien only)
 * @param {Object} data - { ngay_tra, ma_hang, mau, xuong, to, so_luong_tra }
 * @returns {Promise<Object>}
 */
export async function createDefectReturn(data) {
  return apiClient('/working/exceptions/defects/', {
    method: 'POST',
    body: data,
  });
}

/**
 * Submit new Sample Take Ticket (Hoan Thien only)
 * @param {Object} data - { ngay_lay, ma_hang, mau, nguoi_lay, so_luong_lay }
 * @returns {Promise<Object>}
 */
export async function createSampleTake(data) {
  return apiClient('/working/exceptions/samples/', {
    method: 'POST',
    body: data,
  });
}

/**
 * Receive back defect items
 * @param {number|string} id - Ticket ID
 * @param {Object} data - { quantity, ghi_chu?, ngay_nhan? }
 * @returns {Promise<Object>}
 */
export async function receiveDefectReturn(id, data) {
  return apiClient(`/working/exceptions/defects/${id}/receive/`, {
    method: 'POST',
    body: data,
  });
}

/**
 * Receive back sample items
 * @param {number|string} id - Ticket ID
 * @param {Object} data - { quantity, ghi_chu?, ngay_nhan? }
 * @returns {Promise<Object>}
 */
export async function receiveSampleTake(id, data) {
  return apiClient(`/working/exceptions/samples/${id}/receive/`, {
    method: 'POST',
    body: data,
  });
}

/**
 * List Defect Return Reports
 * @param {Object} [params={}] - { is_pending?, start_date?, end_date? }
 * @returns {Promise<{ count: number, next: string|null, previous: string|null, results: Array<Object> }>}
 */
export async function getDefectReturns(params = {}) {
  const qs = buildQueryString(params);
  return apiClient(`/working/exceptions/defects/${qs}`);
}

/**
 * List Sample Take Reports
 * @param {Object} [params={}] - { is_pending?, start_date?, end_date? }
 * @returns {Promise<{ count: number, next: string|null, previous: string|null, results: Array<Object> }>}
 */
export async function getSampleTakes(params = {}) {
  const qs = buildQueryString(params);
  return apiClient(`/working/exceptions/samples/${qs}`);
}

export async function createProduct(data) {
  return apiClient('/working/config/products/', {
    method: 'POST',
    body: data,
  });
}

export async function deleteProduct(id) {
  return apiClient(`/working/config/products/${id}/`, {
    method: 'DELETE',
  });
}

export async function createProductColor(data) {
  return apiClient('/working/config/colors/', {
    method: 'POST',
    body: data,
  });
}

export async function updateProductColor(id, data) {
  return apiClient(`/working/config/colors/${id}/`, {
    method: 'PATCH',
    body: data,
  });
}

export async function deleteProductColor(id) {
  return apiClient(`/working/config/colors/${id}/`, {
    method: 'DELETE',
  });
}

export async function getUsers() {
  const allUsers = [];
  let nextEndpoint = '/working/users/';
  let guard = 0;

  while (nextEndpoint && guard < 100) {
    guard += 1;
    const res = await apiClient(nextEndpoint);
    if (Array.isArray(res)) {
      return res;
    }
    if (Array.isArray(res?.results)) {
      allUsers.push(...res.results);
    }
    if (res?.next) {
      const parsed = new URL(res.next, window.location.origin);
      nextEndpoint = parsed.pathname.replace(/^\/api\/v1/, '') + parsed.search;
    } else {
      nextEndpoint = null;
    }
  }

  return allUsers;
}

export async function createUser(data) {
  return apiClient('/working/users/', {
    method: 'POST',
    body: data,
  });
}

export async function updateUser(id, data) {
  return apiClient(`/working/users/${id}/`, {
    method: 'PATCH',
    body: data,
  });
}

export async function deleteUser(id) {
  return apiClient(`/working/users/${id}/`, {
    method: 'DELETE',
  });
}

export async function updateCutReport(id, data) {
  return apiClient(`/working/reports/cut/${id}/`, {
    method: 'PATCH',
    body: data,
  });
}

export async function deleteCutReport(id) {
  return apiClient(`/working/reports/cut/${id}/`, {
    method: 'DELETE',
  });
}

export async function updateProcessReport(id, data) {
  return apiClient(`/working/reports/process/${id}/`, {
    method: 'PATCH',
    body: data,
  });
}

export async function deleteProcessReport(id) {
  return apiClient(`/working/reports/process/${id}/`, {
    method: 'DELETE',
  });
}

export async function updateKcsReport(id, data) {
  return apiClient(`/working/reports/kcs/${id}/`, {
    method: 'PATCH',
    body: data,
  });
}

export async function deleteKcsReport(id) {
  return apiClient(`/working/reports/kcs/${id}/`, {
    method: 'DELETE',
  });
}

export async function updateFinishingReport(id, data) {
  return apiClient(`/working/reports/finishing/${id}/`, {
    method: 'PATCH',
    body: data,
  });
}

export async function deleteFinishingReport(id) {
  return apiClient(`/working/reports/finishing/${id}/`, {
    method: 'DELETE',
  });
}

const EXPORT_TAB_MAP = {
  tracking: { endpoint: '/working/exports/tracking/', filename: 'tracking_data.xlsx' },
  cut: { endpoint: '/working/exports/cut/', filename: 'DuLieuCat.xlsx' },
  process: { endpoint: '/working/exports/process/', filename: 'DuLieuSanXuat.xlsx' },
  kcs: { endpoint: '/working/exports/kcs/', filename: 'DuLieuKCS.xlsx' },
  finishing: { endpoint: '/working/exports/finishing/', filename: 'DuLieuHoanThien.xlsx' },
};

const FILTER_OPTIONS_TAB_MAP = {
  tracking: '/working/dashboards/tracking/filter-options/',
  cut: '/working/reports/cut/filter-options/',
  process: '/working/reports/process/filter-options/',
  kcs: '/working/reports/kcs/filter-options/',
  finishing: '/working/reports/finishing/filter-options/',
};

export async function getProductionFilterOptions(tab, filters = {}) {
  const endpoint = FILTER_OPTIONS_TAB_MAP[tab];
  if (!endpoint) return { columns: {} };
  const qs = buildQueryString(
    tab === 'tracking'
      ? { ma_hang: filters.ma_hang, mau: filters.mau }
      : {
          ma_hang: filters.ma_hang,
          mau: filters.mau,
          nguoi_nhap_name: filters.nguoi_nhap_name,
          xuong: filters.xuong,
          to: filters.to,
          start_date: filters.start_date,
          end_date: filters.end_date,
        }
  );
  return apiClient(`${endpoint}${qs}`);
}

export async function exportProductionExcel(tab, filters = {}) {
  const cfg = EXPORT_TAB_MAP[tab];
  if (!cfg) {
    throw new Error('Tab báo cáo không hỗ trợ xuất Excel.');
  }
  const qs = buildQueryString(
    tab === 'tracking'
      ? { ma_hang: filters.ma_hang, mau: filters.mau }
      : {
          ma_hang: filters.ma_hang,
          mau: filters.mau,
          nguoi_nhap_name: filters.nguoi_nhap_name,
          xuong: filters.xuong,
          to: filters.to,
          start_date: filters.start_date,
          end_date: filters.end_date,
        }
  );
  return downloadBlob(`${cfg.endpoint}${qs}`, cfg.filename);
}

export default {
  getTrackingDashboard,
  getCutDashboard,
  getProcessDashboard,
  getKcsDashboard,
  getFinishingDashboard,
  getCutReports,
  getProcessReports,
  getKcsReports,
  getFinishingReports,
  getProductsConfig,
  getCascadeConfig,
  createCutReport,
  createProcessReport,
  createKcsReport,
  createFinishingReport,
  createDefectReturn,
  createSampleTake,
  receiveDefectReturn,
  receiveSampleTake,
  getDefectReturns,
  getSampleTakes,
  createProduct,
  deleteProduct,
  createProductColor,
  updateProductColor,
  deleteProductColor,
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  updateCutReport,
  deleteCutReport,
  updateProcessReport,
  deleteProcessReport,
  updateKcsReport,
  deleteKcsReport,
  updateFinishingReport,
  deleteFinishingReport,
  getProductionFilterOptions,
  exportProductionExcel,
};
