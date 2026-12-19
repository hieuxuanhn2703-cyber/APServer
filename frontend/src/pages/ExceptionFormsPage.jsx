import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import useWorkerForm from '../hooks/useWorkerForm';
import {
  WorkerFormShell,
  WorkerFormField,
  WorkerNumberInput,
  ProductColorCascade,
  FormErrorSummary,
  FormSubmitButton,
  FormSuccessCard,
} from '../components/worker';
import ReceiveExceptionModal from '../components/worker/ReceiveExceptionModal';
import {
  getDefectReturns,
  getSampleTakes,
  createDefectReturn,
  createSampleTake,
} from '../api/working';
import './ExceptionForms.css';

const getTodayISO = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatDateDisplay = (isoDate) => {
  if (!isoDate) return '-';
  const parts = String(isoDate).split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return isoDate;
};

const normalizeTab = (rawTab) => {
  if (rawTab === 'sample' || rawTab === 'tab-lay-mau') return 'sample';
  return 'defect';
};

const NGUOI_LAY_OPTIONS = ['Kỹ thuật', 'KCS', 'Lãnh đạo', 'Khác'];

function ReceiveLogsList({ logs }) {
  if (!logs || logs.length === 0) {
    return <span style={{ color: '#64748b', fontSize: '0.82rem' }}>Chưa nhận lần nào</span>;
  }
  return (
    <div style={{ fontSize: '0.82rem', lineHeight: 1.5 }}>
      {logs.map((log) => (
        <div key={log.id}>
          • {formatDateDisplay(log.ngay_nhan)}: <strong>+{log.so_luong}</strong> ({log.nguoi_nhap_name || 'N/A'})
          {log.ghi_chu ? ` - ${log.ghi_chu}` : ''}
        </div>
      ))}
    </div>
  );
}

export function ExceptionFormsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = normalizeTab(searchParams.get('tab'));

  const isCreator = user?.role === 'HOAN_THIEN';
  const canReceive = ['HOAN_THIEN', 'QUAN_LY', 'PREMIUM'].includes(user?.role);

  // List states per tab
  const [isPendingOnly, setIsPendingOnly] = useState(true);
  const [page, setPage] = useState(1);
  const [listData, setListData] = useState({ count: 0, next: null, previous: null, results: [] });
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState(null);

  // Success messages
  const [defectSuccessMsg, setDefectSuccessMsg] = useState(null);
  const [sampleSuccessMsg, setSampleSuccessMsg] = useState(null);

  // Receive modal state
  const [modalTicket, setModalTicket] = useState(null);

  const fetchList = useCallback(async (overridePage) => {
    const targetPage = overridePage ?? page;
    setListLoading(true);
    setListError(null);
    try {
      const params = { page: targetPage };
      if (isPendingOnly) {
        params.is_pending = 'true';
      }
      const res =
        activeTab === 'defect'
          ? await getDefectReturns(params)
          : await getSampleTakes(params);
      setListData({
        count: res?.count ?? (Array.isArray(res) ? res.length : 0),
        next: res?.next || null,
        previous: res?.previous || null,
        results: Array.isArray(res?.results) ? res.results : Array.isArray(res) ? res : [],
      });
    } catch (err) {
      console.error('Failed to load exception tickets:', err);
      setListError(err?.message || 'Không thể tải danh sách phiếu ngoại lệ.');
    } finally {
      setListLoading(false);
    }
  }, [activeTab, isPendingOnly, page]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const handleTabChange = (nextTab) => {
    if (nextTab === activeTab) return;
    setPage(1);
    setSearchParams({ tab: nextTab });
  };

  const handleFilterChange = (pendingFlag) => {
    if (pendingFlag === isPendingOnly) return;
    setIsPendingOnly(pendingFlag);
    setPage(1);
  };

  // Tab 1: Defect Return form
  const createDefectInitial = () => ({
    ngay_tra: getTodayISO(),
    ma_hang: '',
    mau: '',
    xuong: 0,
    to: 0,
    so_luong_tra: 0,
  });

  const defectForm = useWorkerForm({
    initialValues: createDefectInitial(),
    validate: (values) => {
      const errs = {};
      if (!values.ngay_tra) {
        errs.ngay_tra = 'Vui lòng chọn ngày trả.';
      }
      if (!values.ma_hang) {
        errs.ma_hang = 'Vui lòng chọn mã hàng.';
      }
      if (!values.mau) {
        errs.mau = 'Vui lòng chọn màu sắc.';
      }
      if (!values.xuong || Number(values.xuong) < 1) {
        errs.xuong = 'Vui lòng nhập số xưởng khác 0.';
      }
      if (!values.to || Number(values.to) < 1) {
        errs.to = 'Vui lòng nhập số tổ khác 0.';
      }
      if (!values.so_luong_tra || Number(values.so_luong_tra) < 1) {
        errs.so_luong_tra = 'Vui lòng nhập số lượng khác 0.';
      }
      return errs;
    },
    onSubmit: async (values) => createDefectReturn(values),
    onSuccess: async (res, values) => {
      setDefectSuccessMsg(
        `Đã lưu phiếu trả hàng lỗi #${res?.id ?? ''} cho mã hàng ${values.ma_hang} (${values.mau}) — SL: ${values.so_luong_tra}!`
      );
      defectForm.resetForm(createDefectInitial());
      setPage(1);
      await fetchList(1);
    },
  });

  // Tab 2: Sample Take form
  const createSampleInitial = () => ({
    ngay_lay: getTodayISO(),
    ma_hang: '',
    mau: '',
    nguoi_lay_choice: '',
    nguoi_lay_khac: '',
    so_luong_lay: 0,
  });

  const sampleForm = useWorkerForm({
    initialValues: createSampleInitial(),
    validate: (values) => {
      const errs = {};
      if (!values.ngay_lay) {
        errs.ngay_lay = 'Vui lòng chọn ngày lấy.';
      }
      if (!values.ma_hang) {
        errs.ma_hang = 'Vui lòng chọn mã hàng.';
      }
      if (!values.mau) {
        errs.mau = 'Vui lòng chọn màu sắc.';
      }
      if (!values.nguoi_lay_choice) {
        errs.nguoi_lay_choice = 'Vui lòng chọn người lấy mẫu.';
      } else if (values.nguoi_lay_choice === 'Khác' && !values.nguoi_lay_khac.trim()) {
        errs.nguoi_lay_khac = 'Vui lòng nhập tên người lấy.';
      }
      if (!values.so_luong_lay || Number(values.so_luong_lay) < 1) {
        errs.so_luong_lay = 'Vui lòng nhập số lượng khác 0.';
      }
      return errs;
    },
    onSubmit: async (values) => {
      const nguoiLay =
        values.nguoi_lay_choice === 'Khác'
          ? values.nguoi_lay_khac.trim()
          : values.nguoi_lay_choice;
      return createSampleTake({
        ngay_lay: values.ngay_lay,
        ma_hang: values.ma_hang,
        mau: values.mau,
        nguoi_lay: nguoiLay,
        so_luong_lay: values.so_luong_lay,
      });
    },
    onSuccess: async (res, values) => {
      const nguoiLay =
        values.nguoi_lay_choice === 'Khác'
          ? values.nguoi_lay_khac.trim()
          : values.nguoi_lay_choice;
      setSampleSuccessMsg(
        `Đã lưu phiếu lấy mẫu #${res?.id ?? ''} cho mã hàng ${values.ma_hang} (${values.mau}) — ${nguoiLay} (${values.so_luong_lay})!`
      );
      sampleForm.resetForm(createSampleInitial());
      setPage(1);
      await fetchList(1);
    },
  });

  const isPurple = activeTab === 'sample';
  const totalPages = Math.max(1, Math.ceil((listData.count || 0) / 20));

  return (
    <div className="exc-container">
      {/* Header Banner */}
      <div
        className="card fade-in"
        style={{
          marginBottom: '20px',
          borderLeft: `4px solid ${isPurple ? '#7c3aed' : '#2563eb'}`,
          padding: '16px 20px',
          background: '#ffffff',
          borderRadius: '12px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div>
            <h2 style={{ fontSize: '1.08rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
              Hoàn Thiện — Ngoại Lệ (Trả Hàng Lỗi & Lấy Hàng Mẫu)
            </h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px', marginBottom: 0 }}>
              Theo dõi phiếu trả hàng lỗi về tổ sản xuất, phiếu lấy hàng mẫu và ghi nhận từng đợt nhận lại.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {isCreator && (
              <Link
                to="/working/hoan-thien"
                className="btn-entry-list"
                style={{ minHeight: '36px', padding: '6px 12px', fontSize: '0.84rem' }}
              >
                Về form Hoàn Thiện
              </Link>
            )}
            <span
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: 700,
                background: '#f1f5f9',
                color: isPurple ? '#7c3aed' : '#2563eb',
                border: '1px solid #e2e8f0',
              }}
            >
              Vai trò: {user?.role}
            </span>
          </div>
        </div>
      </div>

      <WorkerFormShell
        title="Quản Lý Phiếu Ngoại Lệ Hoàn Thiện"
        subtitle="Chuyển đổi giữa Trả Hàng Lỗi và Lấy Hàng Mẫu"
        icon={
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke={isPurple ? '#7c3aed' : '#2563eb'}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
            <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
            <line x1="12" y1="22.08" x2="12" y2="12"></line>
          </svg>
        }
      >
        {/* Tabs */}
        <div className="exc-tabs-wrapper" role="tablist" aria-label="Loại phiếu ngoại lệ">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'defect'}
            className={`exc-tab-btn ${activeTab === 'defect' ? 'active' : ''}`}
            onClick={() => handleTabChange('defect')}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 12h18M3 12l6-6M3 12l6 6"></path>
            </svg>
            <span>1. Trả Hàng Lỗi</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sample'}
            className={`exc-tab-btn exc-tab-purple ${activeTab === 'sample' ? 'active' : ''}`}
            onClick={() => handleTabChange('sample')}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
            </svg>
            <span>2. Lấy Hàng Mẫu</span>
          </button>
        </div>

        {/* Non-creator notice */}
        {!isCreator && (
          <div className="exc-notice-banner" role="status">
            Chế độ xem & nhận lại ({user?.role}): Chỉ vai trò <strong>HOAN_THIEN</strong> mới có quyền tạo phiếu ngoại lệ mới. Bạn có thể theo dõi danh sách và bấm <strong>Nhận Lại</strong> cho các phiếu đang treo.
          </div>
        )}

        {/* TAB 1: DEFECT RETURN */}
        {activeTab === 'defect' && (
          <div>
            {isCreator && (
              <>
                {defectSuccessMsg && (
                  <FormSuccessCard
                    message={defectSuccessMsg}
                    onContinue={() => setDefectSuccessMsg(null)}
                    continueLabel="Đóng thông báo"
                  />
                )}

                <FormErrorSummary
                  error={defectForm.submitError}
                  fieldErrors={defectForm.errors}
                  onDismiss={defectForm.clearErrors}
                />

                <form onSubmit={defectForm.handleSubmit} noValidate>
                  <div className="entry-section-header">
                    Nhập phiếu trả hàng lỗi về tổ sản xuất
                  </div>
                  <div className="entry-grid grid-cols-3">
                    <WorkerFormField
                      label="Ngày trả"
                      htmlFor="id_ngay_tra"
                      required
                      error={defectForm.errors.ngay_tra}
                    >
                      <input
                        type="date"
                        id="id_ngay_tra"
                        name="ngay_tra"
                        className="entry-input-date"
                        value={defectForm.values.ngay_tra}
                        onChange={(e) => {
                          setDefectSuccessMsg(null);
                          defectForm.handleChange(e);
                        }}
                        disabled={defectForm.isSubmitting}
                      />
                    </WorkerFormField>

                    <ProductColorCascade
                      selectedProduct={defectForm.values.ma_hang}
                      selectedColor={defectForm.values.mau}
                      onChangeProduct={(val) => {
                        setDefectSuccessMsg(null);
                        defectForm.setFieldValue('ma_hang', val);
                      }}
                      onChangeColor={(val) => {
                        setDefectSuccessMsg(null);
                        defectForm.setFieldValue('mau', val);
                      }}
                      productError={defectForm.errors.ma_hang}
                      colorError={defectForm.errors.mau}
                      disabled={defectForm.isSubmitting}
                      required
                    />

                    <WorkerFormField
                      label="Xưởng"
                      htmlFor="id_xuong_defect"
                      required
                      error={defectForm.errors.xuong}
                    >
                      <WorkerNumberInput
                        id="id_xuong_defect"
                        name="xuong"
                        value={defectForm.values.xuong}
                        onChange={(name, val) => {
                          setDefectSuccessMsg(null);
                          defectForm.handleNumberChange(name, val);
                        }}
                        disabled={defectForm.isSubmitting}
                      />
                    </WorkerFormField>

                    <WorkerFormField
                      label="Tổ"
                      htmlFor="id_to_defect"
                      required
                      error={defectForm.errors.to}
                    >
                      <WorkerNumberInput
                        id="id_to_defect"
                        name="to"
                        value={defectForm.values.to}
                        onChange={(name, val) => {
                          setDefectSuccessMsg(null);
                          defectForm.handleNumberChange(name, val);
                        }}
                        disabled={defectForm.isSubmitting}
                      />
                    </WorkerFormField>

                    <WorkerFormField
                      label="Số lượng trả"
                      htmlFor="id_so_luong_tra"
                      required
                      error={defectForm.errors.so_luong_tra}
                    >
                      <WorkerNumberInput
                        id="id_so_luong_tra"
                        name="so_luong_tra"
                        value={defectForm.values.so_luong_tra}
                        onChange={(name, val) => {
                          setDefectSuccessMsg(null);
                          defectForm.handleNumberChange(name, val);
                        }}
                        disabled={defectForm.isSubmitting}
                      />
                    </WorkerFormField>
                  </div>

                  <div className="entry-actions-row">
                    <FormSubmitButton
                      isSubmitting={defectForm.isSubmitting}
                      label="Lưu Phiếu Trả Hàng Lỗi"
                      submittingLabel="Đang lưu phiếu..."
                    />
                    <button
                      type="button"
                      className="btn-entry-list"
                      onClick={() => {
                        defectForm.resetForm(createDefectInitial());
                        setDefectSuccessMsg(null);
                      }}
                      disabled={defectForm.isSubmitting}
                    >
                      Làm mới biểu mẫu
                    </button>
                  </div>
                </form>
              </>
            )}

            {/* List Header & Filter */}
            <div className={`exc-list-header ${!isCreator ? 'no-form-top' : ''}`}>
              <div className="entry-section-header" style={{ margin: 0, borderBottom: 'none', paddingBottom: 0 }}>
                {isPendingOnly
                  ? 'Hàng trả lỗi đang treo (Chờ nhận lại)'
                  : 'Tất cả lịch sử phiếu trả hàng lỗi'}
              </div>
              <div className="exc-filter-group">
                <button
                  type="button"
                  className={`exc-filter-btn ${isPendingOnly ? 'active' : ''}`}
                  onClick={() => handleFilterChange(true)}
                >
                  Đang treo
                </button>
                <button
                  type="button"
                  className={`exc-filter-btn ${!isPendingOnly ? 'active' : ''}`}
                  onClick={() => handleFilterChange(false)}
                >
                  Tất cả lịch sử
                </button>
              </div>
            </div>

            {listError && (
              <div className="entry-error-card" role="alert">
                <div className="entry-error-header">
                  <span>{listError}</span>
                </div>
              </div>
            )}

            {listLoading ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                Đang tải danh sách phiếu trả hàng lỗi...
              </div>
            ) : listData.results.length === 0 ? (
              <div className="exc-empty-box">
                {isPendingOnly
                  ? 'Hiện không có hàng trả lỗi nào đang treo (Đã nhận đủ toàn bộ).'
                  : 'Chưa có phiếu trả hàng lỗi nào trong hệ thống.'}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="exc-desktop-table">
                  <div className="exc-table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>Ngày trả</th>
                          <th>Mã - Màu</th>
                          <th>Xưởng - Tổ</th>
                          <th>Người nhập</th>
                          <th>S.L Trả</th>
                          <th>Đã Nhận Lại</th>
                          <th>Trạng Thái</th>
                          <th>Lịch Sử Nhận Từng Lần</th>
                          {canReceive && <th>Thao Tác</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {listData.results.map((item) => {
                          const pending = Number(item.so_luong_treo || 0);
                          return (
                            <tr key={item.id}>
                              <td>{formatDateDisplay(item.ngay_tra)}</td>
                              <td>
                                <strong>{item.ma_hang}</strong>
                                <br />
                                <small style={{ color: '#64748b' }}>{item.mau}</small>
                              </td>
                              <td>
                                Xưởng {item.xuong} - Tổ {item.to}
                              </td>
                              <td>
                                <small style={{ color: '#475569', fontWeight: 600 }}>
                                  {item.nguoi_nhap_name || 'N/A'}
                                </small>
                              </td>
                              <td style={{ fontWeight: 700 }}>{item.so_luong_tra}</td>
                              <td style={{ fontWeight: 700, color: '#16a34a' }}>
                                {item.so_luong_nhan_lai}
                              </td>
                              <td>
                                {pending > 0 ? (
                                  <span className="exc-status-badge exc-status-treo">
                                    Còn thiếu {pending}
                                  </span>
                                ) : (
                                  <span className="exc-status-badge exc-status-xong">
                                    Đã nhận đủ
                                  </span>
                                )}
                              </td>
                              <td className="exc-col-logs">
                                <ReceiveLogsList logs={item.receive_logs} />
                              </td>
                              {canReceive && (
                                <td>
                                  {pending > 0 ? (
                                    <button
                                      type="button"
                                      className="exc-btn-receive"
                                      onClick={() => setModalTicket({ type: 'defect', item })}
                                    >
                                      Nhận Lại
                                    </button>
                                  ) : (
                                    <span style={{ color: '#15803d', fontSize: '0.82rem', fontWeight: 600 }}>
                                      ✓ Hoàn tất
                                    </span>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile Cards */}
                <div className="exc-mobile-cards">
                  {listData.results.map((item) => {
                    const pending = Number(item.so_luong_treo || 0);
                    return (
                      <div
                        key={item.id}
                        className={`exc-mobile-card ${pending === 0 ? 'done' : ''}`}
                      >
                        <div className="exc-mobile-card-header">
                          <div>
                            <div className="exc-mobile-card-title">
                              {item.ma_hang} — {item.mau}
                            </div>
                            <div className="exc-mobile-card-subtitle">
                              Ngày trả: {formatDateDisplay(item.ngay_tra)}
                            </div>
                          </div>
                          {pending > 0 ? (
                            <span className="exc-status-badge exc-status-treo">
                              Còn thiếu {pending}
                            </span>
                          ) : (
                            <span className="exc-status-badge exc-status-xong">
                              Đã nhận đủ
                            </span>
                          )}
                        </div>

                        <div className="exc-mobile-card-details">
                          <div>
                            <div className="exc-mobile-detail-label">Nơi sửa</div>
                            <div className="exc-mobile-detail-val">
                              Xưởng {item.xuong} - Tổ {item.to}
                            </div>
                          </div>
                          <div>
                            <div className="exc-mobile-detail-label">Người nhập</div>
                            <div className="exc-mobile-detail-val">
                              {item.nguoi_nhap_name || 'N/A'}
                            </div>
                          </div>
                          <div>
                            <div className="exc-mobile-detail-label">Số lượng trả</div>
                            <div className="exc-mobile-detail-val" style={{ color: '#dc2626' }}>
                              {item.so_luong_tra}
                            </div>
                          </div>
                          <div>
                            <div className="exc-mobile-detail-label">Đã nhận lại</div>
                            <div className="exc-mobile-detail-val" style={{ color: '#16a34a' }}>
                              {item.so_luong_nhan_lai}
                            </div>
                          </div>
                        </div>

                        {item.receive_logs && item.receive_logs.length > 0 && (
                          <div className="exc-receipt-history">
                            <div className="exc-receipt-history-header">
                              Lịch sử nhận lại ({item.receive_logs.length} lần):
                            </div>
                            {item.receive_logs.map((log) => (
                              <div key={log.id} className="exc-receipt-history-item">
                                <span>
                                  {formatDateDisplay(log.ngay_nhan)} ({log.nguoi_nhap_name || 'N/A'})
                                  {log.ghi_chu ? ` — ${log.ghi_chu}` : ''}
                                </span>
                                <span className="exc-receipt-qty">+{log.so_luong}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {canReceive && pending > 0 && (
                          <button
                            type="button"
                            className="exc-btn-card-receive"
                            onClick={() => setModalTicket({ type: 'defect', item })}
                          >
                            Nhận Lại
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2: SAMPLE TAKE */}
        {activeTab === 'sample' && (
          <div>
            {isCreator && (
              <>
                {sampleSuccessMsg && (
                  <FormSuccessCard
                    message={sampleSuccessMsg}
                    onContinue={() => setSampleSuccessMsg(null)}
                    continueLabel="Đóng thông báo"
                  />
                )}

                <FormErrorSummary
                  error={sampleForm.submitError}
                  fieldErrors={sampleForm.errors}
                  onDismiss={sampleForm.clearErrors}
                />

                <form onSubmit={sampleForm.handleSubmit} noValidate>
                  <div className="entry-section-header">Nhập phiếu lấy hàng mẫu</div>
                  <div className="entry-grid grid-cols-3">
                    <WorkerFormField
                      label="Ngày lấy"
                      htmlFor="id_ngay_lay"
                      required
                      error={sampleForm.errors.ngay_lay}
                    >
                      <input
                        type="date"
                        id="id_ngay_lay"
                        name="ngay_lay"
                        className="entry-input-date"
                        value={sampleForm.values.ngay_lay}
                        onChange={(e) => {
                          setSampleSuccessMsg(null);
                          sampleForm.handleChange(e);
                        }}
                        disabled={sampleForm.isSubmitting}
                      />
                    </WorkerFormField>

                    <ProductColorCascade
                      selectedProduct={sampleForm.values.ma_hang}
                      selectedColor={sampleForm.values.mau}
                      onChangeProduct={(val) => {
                        setSampleSuccessMsg(null);
                        sampleForm.setFieldValue('ma_hang', val);
                      }}
                      onChangeColor={(val) => {
                        setSampleSuccessMsg(null);
                        sampleForm.setFieldValue('mau', val);
                      }}
                      productError={sampleForm.errors.ma_hang}
                      colorError={sampleForm.errors.mau}
                      disabled={sampleForm.isSubmitting}
                      required
                    />

                    <WorkerFormField
                      label="Người lấy"
                      htmlFor="id_nguoi_lay_choice"
                      required
                      error={sampleForm.errors.nguoi_lay_choice}
                    >
                      <select
                        id="id_nguoi_lay_choice"
                        name="nguoi_lay_choice"
                        className="entry-select"
                        value={sampleForm.values.nguoi_lay_choice}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSampleSuccessMsg(null);
                          sampleForm.setFieldValue('nguoi_lay_choice', val);
                          if (val !== 'Khác') {
                            sampleForm.setFieldValue('nguoi_lay_khac', '');
                          }
                        }}
                        disabled={sampleForm.isSubmitting}
                      >
                        <option value="">-- Chọn người lấy --</option>
                        {NGUOI_LAY_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </WorkerFormField>

                    {sampleForm.values.nguoi_lay_choice === 'Khác' && (
                      <WorkerFormField
                        label="Tên người lấy (Khác)"
                        htmlFor="id_nguoi_lay_khac"
                        required
                        error={sampleForm.errors.nguoi_lay_khac}
                      >
                        <input
                          type="text"
                          id="id_nguoi_lay_khac"
                          name="nguoi_lay_khac"
                          className="entry-input"
                          placeholder="Nhập tên người lấy..."
                          value={sampleForm.values.nguoi_lay_khac}
                          onChange={(e) => {
                            setSampleSuccessMsg(null);
                            sampleForm.handleChange(e);
                          }}
                          disabled={sampleForm.isSubmitting}
                        />
                      </WorkerFormField>
                    )}

                    <WorkerFormField
                      label="Số lượng lấy"
                      htmlFor="id_so_luong_lay"
                      required
                      error={sampleForm.errors.so_luong_lay}
                    >
                      <WorkerNumberInput
                        id="id_so_luong_lay"
                        name="so_luong_lay"
                        value={sampleForm.values.so_luong_lay}
                        onChange={(name, val) => {
                          setSampleSuccessMsg(null);
                          sampleForm.handleNumberChange(name, val);
                        }}
                        disabled={sampleForm.isSubmitting}
                      />
                    </WorkerFormField>
                  </div>

                  <div className="entry-actions-row">
                    <FormSubmitButton
                      isSubmitting={sampleForm.isSubmitting}
                      label="Lưu Phiếu Lấy Mẫu"
                      submittingLabel="Đang lưu phiếu..."
                    />
                    <button
                      type="button"
                      className="btn-entry-list"
                      onClick={() => {
                        sampleForm.resetForm(createSampleInitial());
                        setSampleSuccessMsg(null);
                      }}
                      disabled={sampleForm.isSubmitting}
                    >
                      Làm mới biểu mẫu
                    </button>
                  </div>
                </form>
              </>
            )}

            {/* List Header & Filter */}
            <div className={`exc-list-header ${!isCreator ? 'no-form-top' : ''}`}>
              <div className="entry-section-header" style={{ margin: 0, borderBottom: 'none', paddingBottom: 0 }}>
                {isPendingOnly
                  ? 'Hàng mẫu đang treo (Chờ nhận lại)'
                  : 'Tất cả lịch sử phiếu lấy hàng mẫu'}
              </div>
              <div className="exc-filter-group">
                <button
                  type="button"
                  className={`exc-filter-btn purple ${isPendingOnly ? 'active' : ''}`}
                  onClick={() => handleFilterChange(true)}
                >
                  Đang treo
                </button>
                <button
                  type="button"
                  className={`exc-filter-btn purple ${!isPendingOnly ? 'active' : ''}`}
                  onClick={() => handleFilterChange(false)}
                >
                  Tất cả lịch sử
                </button>
              </div>
            </div>

            {listError && (
              <div className="entry-error-card" role="alert">
                <div className="entry-error-header">
                  <span>{listError}</span>
                </div>
              </div>
            )}

            {listLoading ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                Đang tải danh sách phiếu lấy hàng mẫu...
              </div>
            ) : listData.results.length === 0 ? (
              <div className="exc-empty-box">
                {isPendingOnly
                  ? 'Hiện không có hàng lấy mẫu nào đang treo (Đã nhận đủ toàn bộ).'
                  : 'Chưa có phiếu lấy mẫu nào trong hệ thống.'}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="exc-desktop-table">
                  <div className="exc-table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>Ngày lấy</th>
                          <th>Mã - Màu</th>
                          <th>Người lấy</th>
                          <th>Người nhập</th>
                          <th>S.L Lấy</th>
                          <th>Đã Nhận Lại</th>
                          <th>Trạng Thái</th>
                          <th>Lịch Sử Nhận Từng Lần</th>
                          {canReceive && <th>Thao Tác</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {listData.results.map((item) => {
                          const pending = Number(item.so_luong_treo || 0);
                          return (
                            <tr key={item.id}>
                              <td>{formatDateDisplay(item.ngay_lay)}</td>
                              <td>
                                <strong>{item.ma_hang}</strong>
                                <br />
                                <small style={{ color: '#64748b' }}>{item.mau}</small>
                              </td>
                              <td>
                                <span className="exc-sample-taker-badge">{item.nguoi_lay}</span>
                              </td>
                              <td>
                                <small style={{ color: '#475569', fontWeight: 600 }}>
                                  {item.nguoi_nhap_name || 'N/A'}
                                </small>
                              </td>
                              <td style={{ fontWeight: 700 }}>{item.so_luong_lay}</td>
                              <td style={{ fontWeight: 700, color: '#16a34a' }}>
                                {item.so_luong_nhan_lai}
                              </td>
                              <td>
                                {pending > 0 ? (
                                  <span className="exc-status-badge exc-status-treo">
                                    Còn thiếu {pending}
                                  </span>
                                ) : (
                                  <span className="exc-status-badge exc-status-xong">
                                    Đã nhận đủ
                                  </span>
                                )}
                              </td>
                              <td className="exc-col-logs">
                                <ReceiveLogsList logs={item.receive_logs} />
                              </td>
                              {canReceive && (
                                <td>
                                  {pending > 0 ? (
                                    <button
                                      type="button"
                                      className="exc-btn-receive purple"
                                      onClick={() => setModalTicket({ type: 'sample', item })}
                                    >
                                      Nhận Lại
                                    </button>
                                  ) : (
                                    <span style={{ color: '#15803d', fontSize: '0.82rem', fontWeight: 600 }}>
                                      ✓ Hoàn tất
                                    </span>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile Cards */}
                <div className="exc-mobile-cards">
                  {listData.results.map((item) => {
                    const pending = Number(item.so_luong_treo || 0);
                    return (
                      <div
                        key={item.id}
                        className={`exc-mobile-card ${pending === 0 ? 'done' : 'purple'}`}
                      >
                        <div className="exc-mobile-card-header">
                          <div>
                            <div className="exc-mobile-card-title">
                              {item.ma_hang} — {item.mau}
                            </div>
                            <div className="exc-mobile-card-subtitle">
                              Ngày lấy: {formatDateDisplay(item.ngay_lay)}
                            </div>
                          </div>
                          {pending > 0 ? (
                            <span className="exc-status-badge exc-status-treo">
                              Còn thiếu {pending}
                            </span>
                          ) : (
                            <span className="exc-status-badge exc-status-xong">
                              Đã nhận đủ
                            </span>
                          )}
                        </div>

                        <div className="exc-mobile-card-details">
                          <div>
                            <div className="exc-mobile-detail-label">Người lấy mẫu</div>
                            <div className="exc-mobile-detail-val" style={{ color: '#7c3aed' }}>
                              {item.nguoi_lay}
                            </div>
                          </div>
                          <div>
                            <div className="exc-mobile-detail-label">Người nhập</div>
                            <div className="exc-mobile-detail-val">
                              {item.nguoi_nhap_name || 'N/A'}
                            </div>
                          </div>
                          <div>
                            <div className="exc-mobile-detail-label">Số lượng lấy</div>
                            <div className="exc-mobile-detail-val" style={{ color: '#dc2626' }}>
                              {item.so_luong_lay}
                            </div>
                          </div>
                          <div>
                            <div className="exc-mobile-detail-label">Đã nhận lại</div>
                            <div className="exc-mobile-detail-val" style={{ color: '#16a34a' }}>
                              {item.so_luong_nhan_lai}
                            </div>
                          </div>
                        </div>

                        {item.receive_logs && item.receive_logs.length > 0 && (
                          <div className="exc-receipt-history">
                            <div className="exc-receipt-history-header">
                              Lịch sử nhận lại ({item.receive_logs.length} lần):
                            </div>
                            {item.receive_logs.map((log) => (
                              <div key={log.id} className="exc-receipt-history-item">
                                <span>
                                  {formatDateDisplay(log.ngay_nhan)} ({log.nguoi_nhap_name || 'N/A'})
                                  {log.ghi_chu ? ` — ${log.ghi_chu}` : ''}
                                </span>
                                <span className="exc-receipt-qty">+{log.so_luong}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {canReceive && pending > 0 && (
                          <button
                            type="button"
                            className="exc-btn-card-receive purple"
                            onClick={() => setModalTicket({ type: 'sample', item })}
                          >
                            Nhận Lại
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* Pagination */}
        {(listData.next || listData.previous || listData.count > listData.results.length) && (
          <div className="exc-pagination">
            <span>
              Trang {page} / {totalPages} (Tổng {listData.count} phiếu)
            </span>
            <div className="exc-pagination-btns">
              <button
                type="button"
                className="exc-filter-btn"
                disabled={!listData.previous || listLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trước
              </button>
              <button
                type="button"
                className="exc-filter-btn"
                disabled={!listData.next || listLoading}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </WorkerFormShell>

      <ReceiveExceptionModal
        ticket={modalTicket}
        onClose={() => setModalTicket(null)}
        onReceived={fetchList}
      />
    </div>
  );
}

export default ExceptionFormsPage;
