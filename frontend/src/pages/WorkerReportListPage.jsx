import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import useCascadeConfig from '../hooks/useCascadeConfig';
import { useRoles } from '../hooks/useRoles';
import {
  WorkerFormShell,
  WorkerFormField,
  WorkerNumberInput,
  ProductColorCascade,
  FormErrorSummary,
  FormSubmitButton,
  FormSuccessCard,
} from '../components/worker';
import {
  getCutReports,
  updateCutReport,
  deleteCutReport,
  getProcessReports,
  updateProcessReport,
  deleteProcessReport,
  getKcsReports,
  updateKcsReport,
  deleteKcsReport,
  getFinishingReports,
  updateFinishingReport,
  deleteFinishingReport,
} from '../api/working';
import './WorkerReportListPage.css';

const REPORT_CONFIGS = {
  cut: {
    title: 'Danh Sách Dữ Liệu Tổ Cắt',
    subtitle: 'Tra cứu, chỉnh sửa hoặc xóa phiếu báo cáo Tổ Cắt đã nhập',
    formPath: '/working/to-cat',
    accentColor: '#0284c7',
    fetcher: getCutReports,
    updater: updateCutReport,
    deleter: deleteCutReport,
    metaFields: [],
    stageFields: [
      { key: 'cat_chinh', label: 'Cắt chính' },
      { key: 'cat_lot', label: 'Cắt lót' },
      { key: 'cat_mex', label: 'Cắt mex' },
      { key: 'cat_bong', label: 'Cắt bông' },
    ],
    validate: (values) => {
      const errs = {};
      if (!values.ngay_lam_viec) errs.ngay_lam_viec = 'Vui lòng chọn ngày làm việc.';
      if (!values.ma_hang) errs.ma_hang = 'Vui lòng chọn mã hàng.';
      if (!values.mau) errs.mau = 'Vui lòng chọn màu sắc.';
      return errs;
    },
  },
  process: {
    title: 'Danh Sách Dữ Liệu Sản Xuất (Chuyền May)',
    subtitle: 'Tra cứu, chỉnh sửa hoặc xóa phiếu báo cáo sản lượng chuyền may',
    formPath: '/working/san-xuat',
    accentColor: '#16a34a',
    fetcher: getProcessReports,
    updater: updateProcessReport,
    deleter: deleteProcessReport,
    metaFields: [
      { key: 'xuong', label: 'Xưởng', required: true, min: 1 },
      { key: 'to', label: 'Tổ', required: true, min: 1 },
      { key: 'so_luong_ld', label: 'Số LĐ', required: false, min: 0 },
    ],
    stageFields: [
      { key: 'nhan_btp', label: 'Nhận BTP' },
      { key: 'vao_chuyen', label: 'Vào chuyền' },
      { key: 'giua_chuyen', label: 'Giữa chuyền' },
      { key: 'ra_chuyen', label: 'Ra chuyền' },
      { key: 'thu_hoa', label: 'Thu hóa' },
      { key: 'la_thanh_pham', label: 'Là thành phẩm' },
      { key: 'nhap_hoan_thien', label: 'Nhập hoàn thiện' },
    ],
    validate: (values) => {
      const errs = {};
      if (!values.ngay_lam_viec) errs.ngay_lam_viec = 'Vui lòng chọn ngày làm việc.';
      if (!values.xuong || Number(values.xuong) < 1) errs.xuong = 'Vui lòng nhập số xưởng khác 0.';
      if (!values.to || Number(values.to) < 1) errs.to = 'Vui lòng nhập số tổ khác 0.';
      if (!values.ma_hang) errs.ma_hang = 'Vui lòng chọn mã hàng.';
      if (!values.mau) errs.mau = 'Vui lòng chọn màu sắc.';
      return errs;
    },
  },
  kcs: {
    title: 'Danh Sách Dữ Liệu Quy Trình KCS',
    subtitle: 'Tra cứu, chỉnh sửa hoặc xóa phiếu kiểm tra chất lượng KCS',
    formPath: '/working/kcs',
    accentColor: '#ea580c',
    fetcher: getKcsReports,
    updater: updateKcsReport,
    deleter: deleteKcsReport,
    metaFields: [
      { key: 'xuong', label: 'Xưởng', required: true, min: 1 },
      { key: 'to', label: 'Tổ', required: true, min: 1 },
    ],
    stageFields: [
      { key: 'qua_tay', label: 'Qua tay' },
      { key: 'dat', label: 'Đạt' },
      { key: 'loi', label: 'Lỗi' },
      { key: 'tong_dat', label: 'Tổng đạt' },
    ],
    validate: (values) => {
      const errs = {};
      if (!values.ngay_lam_viec) errs.ngay_lam_viec = 'Vui lòng chọn ngày làm việc.';
      if (!values.xuong || Number(values.xuong) < 1) errs.xuong = 'Vui lòng nhập số xưởng khác 0.';
      if (!values.to || Number(values.to) < 1) errs.to = 'Vui lòng nhập số tổ khác 0.';
      if (!values.ma_hang) errs.ma_hang = 'Vui lòng chọn mã hàng.';
      if (!values.mau) errs.mau = 'Vui lòng chọn màu sắc.';
      return errs;
    },
  },
  finishing: {
    title: 'Danh Sách Dữ Liệu Hoàn Thiện',
    subtitle: 'Tra cứu, chỉnh sửa hoặc xóa phiếu báo cáo công đoạn hoàn thiện',
    formPath: '/working/hoan-thien',
    accentColor: '#9333ea',
    fetcher: getFinishingReports,
    updater: updateFinishingReport,
    deleter: deleteFinishingReport,
    metaFields: [],
    stageFields: [
      { key: 'the_bai', label: 'Thẻ bài' },
      { key: 'gap_hang', label: 'Gấp hàng' },
      { key: 'treo_dong_thung', label: 'Treo đóng thùng' },
    ],
    validate: (values) => {
      const errs = {};
      if (!values.ngay_lam_viec) errs.ngay_lam_viec = 'Vui lòng chọn ngày làm việc.';
      if (!values.ma_hang) errs.ma_hang = 'Vui lòng chọn mã hàng.';
      if (!values.mau) errs.mau = 'Vui lòng chọn màu sắc.';
      return errs;
    },
  },
};

const formatDateDisplay = (isoDate) => {
  if (!isoDate) return '-';
  const parts = String(isoDate).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate;
};

const formatNumber = (val) => Number(val || 0).toLocaleString('en-US');

export function WorkerReportListPage({ reportType = 'cut' }) {
  const cfg = REPORT_CONFIGS[reportType] || REPORT_CONFIGS.cut;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextParam = searchParams.get('next');
  const { cascade } = useCascadeConfig();
  const { hasAnyRole } = useRoles();
  const canEditDelete = hasAnyRole(['PREMIUM', 'QUAN_LY']);

  // Filter & Pagination
  const [filterDate, setFilterDate] = useState('');
  const [filterMaHang, setFilterMaHang] = useState('');
  const [filterMau, setFilterMau] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState({ count: 0, next: null, previous: null, results: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Edit modal state
  const [editItem, setEditItem] = useState(null);
  const [editValues, setEditValues] = useState({});
  const [editErrors, setEditErrors] = useState({});
  const [editSubmitError, setEditSubmitError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const isDeletingRef = useRef(false);

  const productOptions = useMemo(() => {
    return Object.keys(cascade || {}).sort((a, b) => a.localeCompare(b));
  }, [cascade]);

  const colorOptions = useMemo(() => {
    if (filterMaHang && cascade?.[filterMaHang]) {
      return [...cascade[filterMaHang]].sort((a, b) => a.localeCompare(b));
    }
    const set = new Set();
    Object.values(cascade || {}).forEach((colors) => {
      (colors || []).forEach((c) => set.add(c));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [cascade, filterMaHang]);

  const fetchList = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await cfg.fetcher({
        page,
        ngay_lam_viec: filterDate,
        ma_hang: filterMaHang,
        mau: filterMau,
      });
      setData({
        count: res?.count ?? (Array.isArray(res) ? res.length : 0),
        next: res?.next || null,
        previous: res?.previous || null,
        results: Array.isArray(res?.results) ? res.results : Array.isArray(res) ? res : [],
      });
    } catch (err) {
      setError(err?.message || 'Không thể tải danh sách dữ liệu.');
    } finally {
      setIsLoading(false);
    }
  }, [cfg, page, filterDate, filterMaHang, filterMau]);

  useEffect(() => {
    setPage(1);
    setSuccessMsg(null);
    setEditItem(null);
    setDeleteTarget(null);
  }, [reportType]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const handleResetFilters = () => {
    setFilterDate('');
    setFilterMaHang('');
    setFilterMau('');
    setPage(1);
  };

  const openEditModal = (item) => {
    const init = {
      ngay_lam_viec: item.ngay_lam_viec || '',
      ma_hang: item.ma_hang || '',
      mau: item.mau || '',
      size: item.size || 'N/A',
    };
    cfg.metaFields.forEach((f) => {
      init[f.key] = item[f.key] ?? 0;
    });
    cfg.stageFields.forEach((f) => {
      init[f.key] = item[f.key] ?? 0;
    });
    setEditItem(item);
    setEditValues(init);
    setEditErrors({});
    setEditSubmitError(null);
    setIsSaving(false);
    isSavingRef.current = false;
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editItem || isSavingRef.current || isSaving) return;

    const validationErrors = cfg.validate(editValues);
    if (Object.keys(validationErrors).length > 0) {
      setEditErrors(validationErrors);
      const firstKey = Object.keys(validationErrors)[0];
      setEditSubmitError(`Vui lòng kiểm tra lại: ${validationErrors[firstKey]}`);
      return;
    }

    isSavingRef.current = true;
    setIsSaving(true);
    setEditErrors({});
    setEditSubmitError(null);

    try {
      const payload = {
        ngay_lam_viec: editValues.ngay_lam_viec,
        ma_hang: editValues.ma_hang,
        mau: editValues.mau,
        size: editValues.size || 'N/A',
      };
      cfg.metaFields.forEach((f) => {
        payload[f.key] = Number(editValues[f.key] || 0);
      });
      cfg.stageFields.forEach((f) => {
        payload[f.key] = Number(editValues[f.key] || 0);
      });

      await cfg.updater(editItem.id, payload);
      setEditItem(null);

      if (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')) {
        navigate(nextParam);
        return;
      }

      setSuccessMsg(`Đã cập nhật phiếu #${editItem.id} (${editValues.ma_hang} — ${editValues.mau}) thành công!`);
      await fetchList();
    } catch (err) {
      const fieldErrs = {};
      let general = err?.message || 'Không thể cập nhật dữ liệu.';
      if (err?.data && typeof err.data === 'object') {
        if (err.data.error) general = err.data.error;
        else if (err.data.detail) general = err.data.detail;
        Object.entries(err.data).forEach(([k, v]) => {
          if (!['error', 'detail', 'non_field_errors'].includes(k)) {
            fieldErrs[k] = Array.isArray(v) ? v.join(', ') : String(v);
          }
        });
      }
      setEditErrors(fieldErrs);
      setEditSubmitError(general);
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeletingRef.current || isDeleting) return;
    isDeletingRef.current = true;
    setIsDeleting(true);
    setError(null);
    try {
      await cfg.deleter(deleteTarget.id);
      setSuccessMsg(`Đã xóa phiếu #${deleteTarget.id} (${deleteTarget.ma_hang} — ${deleteTarget.mau}).`);
      setDeleteTarget(null);
      if (data.results.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await fetchList();
      }
    } catch (err) {
      setError(err?.data?.error || err?.message || 'Không thể xóa phiếu đã chọn.');
      setDeleteTarget(null);
    } finally {
      isDeletingRef.current = false;
      setIsDeleting(false);
    }
  };

  const backTarget =
    nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : cfg.formPath;
  const totalPages = Math.max(1, Math.ceil((data.count || 0) / 20));

  return (
    <div className="wrl-container">
      <div className="wrl-header-banner" style={{ borderLeft: `4px solid ${cfg.accentColor}` }}>
        <div>
          <h2 style={{ fontSize: '1.08rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
            {cfg.title}
          </h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px', marginBottom: 0 }}>
            {cfg.subtitle}
          </p>
        </div>
        <Link to={backTarget} className="btn-entry-list" style={{ minHeight: '38px', padding: '6px 14px', fontSize: '0.88rem' }}>
          ← Nhập Phiếu Mới
        </Link>
      </div>

      <WorkerFormShell
        title="Danh Sách Bản Ghi"
        subtitle={`Tổng ${data.count} bản ghi`}
        icon={
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke={cfg.accentColor}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="8" y1="6" x2="21" y2="6"></line>
            <line x1="8" y1="12" x2="21" y2="12"></line>
            <line x1="8" y1="18" x2="21" y2="18"></line>
            <line x1="3" y1="6" x2="3.01" y2="6"></line>
            <line x1="3" y1="12" x2="3.01" y2="12"></line>
            <line x1="3" y1="18" x2="3.01" y2="18"></line>
          </svg>
        }
      >
        {successMsg && (
          <FormSuccessCard
            message={successMsg}
            onContinue={() => setSuccessMsg(null)}
            continueLabel="Đóng thông báo"
          />
        )}

        <FormErrorSummary error={error} fieldErrors={{}} onDismiss={() => setError(null)} />

        {/* Filter Bar */}
        <div className="wrl-filter-bar">
          <div className="wrl-filter-field">
            <label htmlFor="wrl_filter_date">Ngày làm việc</label>
            <input
              type="date"
              id="wrl_filter_date"
              className="entry-input-date"
              value={filterDate}
              onChange={(e) => {
                setFilterDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="wrl-filter-field">
            <label htmlFor="wrl_filter_ma">Mã hàng</label>
            <select
              id="wrl_filter_ma"
              className="entry-select"
              value={filterMaHang}
              onChange={(e) => {
                const val = e.target.value;
                setFilterMaHang(val);
                if (val && filterMau && !(cascade?.[val] || []).includes(filterMau)) {
                  setFilterMau('');
                }
                setPage(1);
              }}
            >
              <option value="">-- Tất cả mã hàng --</option>
              {productOptions.map((ma) => (
                <option key={ma} value={ma}>
                  {ma}
                </option>
              ))}
            </select>
          </div>

          <div className="wrl-filter-field">
            <label htmlFor="wrl_filter_mau">Màu sắc</label>
            <select
              id="wrl_filter_mau"
              className="entry-select"
              value={filterMau}
              onChange={(e) => {
                setFilterMau(e.target.value);
                setPage(1);
              }}
            >
              <option value="">-- Tất cả màu --</option>
              {colorOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <button type="button" className="wrl-btn-sm" style={{ height: '40px' }} onClick={handleResetFilters}>
              Đặt lại
            </button>
          </div>
        </div>

        {isLoading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
            Đang tải dữ liệu...
          </div>
        ) : data.results.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '10px' }}>
            Chưa có dữ liệu báo cáo nào phù hợp.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="wrl-desktop-table">
              <div className="wrl-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Người nhập</th>
                      <th>Ngày làm việc</th>
                      {cfg.metaFields.map((f) => (
                        <th key={f.key}>{f.label}</th>
                      ))}
                      <th>Mã hàng</th>
                      <th>Màu</th>
                      <th>Tổng ĐH</th>
                      {cfg.stageFields.map((f) => (
                        <th key={f.key}>{f.label}</th>
                      ))}
                      {canEditDelete && <th>Thao tác</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {data.results.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.nguoi_nhap_name || '-'}</strong>
                        </td>
                        <td>{formatDateDisplay(item.ngay_lam_viec)}</td>
                        {cfg.metaFields.map((f) => (
                          <td key={f.key}>{item[f.key] ?? 0}</td>
                        ))}
                        <td>
                          <strong>{item.ma_hang}</strong>
                        </td>
                        <td>{item.mau}</td>
                        <td style={{ fontWeight: 700, color: '#0369a1' }}>
                          {formatNumber(item.tong_don_hang)}
                        </td>
                        {cfg.stageFields.map((f) => {
                          const val = item[f.key] ?? 0;
                          const cum = item.cumulative?.[f.key] ?? val;
                          return (
                            <td key={f.key}>
                              <strong>{formatNumber(val)}</strong>
                              <span className="wrl-cum-sub">Lũy kế: {formatNumber(cum)}</span>
                            </td>
                          );
                        })}
                        {canEditDelete && (
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <button
                              type="button"
                              className="wrl-btn-sm"
                              style={{ marginRight: '6px' }}
                              onClick={() => openEditModal(item)}
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              className="wrl-btn-sm danger"
                              onClick={() => setDeleteTarget(item)}
                            >
                              Xóa
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Cards */}
            <div className="wrl-mobile-cards">
              {data.results.map((item) => (
                <div
                  key={item.id}
                  className="wrl-mobile-card"
                  style={{ borderLeftColor: cfg.accentColor }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>
                        {item.ma_hang} — {item.mau}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                        {formatDateDisplay(item.ngay_lam_viec)} • {item.nguoi_nhap_name || '-'}
                      </div>
                      {cfg.metaFields.length > 0 && (
                        <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '2px' }}>
                          {cfg.metaFields.map((f) => `${f.label}: ${item[f.key] ?? 0}`).join(' • ')}
                        </div>
                      )}
                    </div>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0369a1' }}>
                      ĐH: {formatNumber(item.tong_don_hang)}
                    </span>
                  </div>

                  <div className="wrl-mobile-grid">
                    {cfg.stageFields.map((f) => {
                      const val = item[f.key] ?? 0;
                      const cum = item.cumulative?.[f.key] ?? val;
                      return (
                        <div key={f.key}>
                          <div style={{ fontSize: '0.76rem', color: '#64748b' }}>{f.label}</div>
                          <strong>{formatNumber(val)}</strong>
                          <span className="wrl-cum-sub">Lũy kế: {formatNumber(cum)}</span>
                        </div>
                      );
                    })}
                  </div>

                  {canEditDelete && (
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                      <button type="button" className="wrl-btn-sm" onClick={() => openEditModal(item)}>
                        Sửa
                      </button>
                      <button type="button" className="wrl-btn-sm danger" onClick={() => setDeleteTarget(item)}>
                        Xóa
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {(data.next || data.previous || data.count > data.results.length) && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <span style={{ fontSize: '0.86rem', color: '#475569' }}>
              Trang {page} / {totalPages} (Tổng {data.count} phiếu)
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="wrl-btn-sm"
                disabled={!data.previous || isLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trước
              </button>
              <button
                type="button"
                className="wrl-btn-sm"
                disabled={!data.next || isLoading}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </WorkerFormShell>

      {/* Edit Modal */}
      {editItem && (
        <div
          className="wrl-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSavingRef.current) setEditItem(null);
          }}
        >
          <div className="wrl-modal-card">
            <h3 style={{ margin: '0 0 10px 0', fontSize: '1.1rem', color: '#0f172a' }}>
              Chỉnh Sửa Phiếu #{editItem.id}
            </h3>

            <FormErrorSummary
              error={editSubmitError}
              fieldErrors={editErrors}
              onDismiss={() => {
                setEditErrors({});
                setEditSubmitError(null);
              }}
            />

            <form onSubmit={handleSaveEdit} noValidate>
              <div className="entry-grid grid-cols-3">
                <WorkerFormField
                  label="Ngày làm việc"
                  htmlFor="edit_ngay_lam_viec"
                  required
                  error={editErrors.ngay_lam_viec}
                >
                  <input
                    type="date"
                    id="edit_ngay_lam_viec"
                    name="ngay_lam_viec"
                    className="entry-input-date"
                    value={editValues.ngay_lam_viec || ''}
                    onChange={(e) => setEditValues((p) => ({ ...p, ngay_lam_viec: e.target.value }))}
                    disabled={isSaving}
                  />
                </WorkerFormField>

                <ProductColorCascade
                  selectedProduct={editValues.ma_hang || ''}
                  selectedColor={editValues.mau || ''}
                  onChangeProduct={(val) => setEditValues((p) => ({ ...p, ma_hang: val }))}
                  onChangeColor={(val) => setEditValues((p) => ({ ...p, mau: val }))}
                  productError={editErrors.ma_hang}
                  colorError={editErrors.mau}
                  disabled={isSaving}
                  required
                />
              </div>

              {cfg.metaFields.length > 0 && (
                <div className="entry-grid grid-cols-3">
                  {cfg.metaFields.map((f) => (
                    <WorkerFormField
                      key={f.key}
                      label={f.label}
                      htmlFor={`edit_${f.key}`}
                      required={f.required}
                      error={editErrors[f.key]}
                    >
                      <WorkerNumberInput
                        id={`edit_${f.key}`}
                        name={f.key}
                        value={editValues[f.key] ?? 0}
                        onChange={(name, val) => setEditValues((p) => ({ ...p, [name]: val }))}
                        disabled={isSaving}
                      />
                    </WorkerFormField>
                  ))}
                </div>
              )}

              <div className="entry-grid grid-cols-2">
                {cfg.stageFields.map((f) => (
                  <WorkerFormField
                    key={f.key}
                    label={f.label}
                    htmlFor={`edit_${f.key}`}
                    error={editErrors[f.key]}
                  >
                    <WorkerNumberInput
                      id={`edit_${f.key}`}
                      name={f.key}
                      value={editValues[f.key] ?? 0}
                      onChange={(name, val) => setEditValues((p) => ({ ...p, [name]: val }))}
                      disabled={isSaving}
                    />
                  </WorkerFormField>
                ))}
              </div>

              <div className="entry-actions-row">
                <FormSubmitButton
                  isSubmitting={isSaving}
                  label="Lưu Thay Đổi"
                  submittingLabel="Đang lưu..."
                />
                <button
                  type="button"
                  className="btn-entry-list"
                  onClick={() => setEditItem(null)}
                  disabled={isSaving}
                >
                  Hủy
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div
          className="wrl-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeletingRef.current) setDeleteTarget(null);
          }}
        >
          <div className="wrl-modal-card" style={{ maxWidth: '420px' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.08rem', color: '#0f172a' }}>
              Xác nhận xóa phiếu
            </h3>
            <p style={{ fontSize: '0.9rem', color: '#475569', marginBottom: '16px' }}>
              Bạn có chắc chắn muốn xóa phiếu <strong>#{deleteTarget.id}</strong> ({deleteTarget.ma_hang} — {deleteTarget.mau}, ngày {formatDateDisplay(deleteTarget.ngay_lam_viec)})?
            </p>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="wrl-btn-sm"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                Hủy
              </button>
              <button
                type="button"
                className="wrl-btn-sm danger"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default WorkerReportListPage;
