import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
import {
  getPrices,
  getExports,
  createExport,
  updateExport,
  deleteExport,
} from '../api/accounting';
import './AccountingSubPages.css';

const getTodayISO = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('en-US')} đ`;

const formatDateDisplay = (isoDate) => {
  if (!isoDate) return '-';
  const parts = String(isoDate).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate;
};

export function AccountingExportPage() {
  const [priceMap, setPriceMap] = useState({});
  const [exportsData, setExportsData] = useState({ count: 0, next: null, previous: null, results: [] });
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Edit modal state
  const [editItem, setEditItem] = useState(null);
  const [editNgayXuat, setEditNgayXuat] = useState('');
  const [editQty, setEditQty] = useState(0);
  const [editDonGia, setEditDonGia] = useState(0);
  const [editGhiChu, setEditGhiChu] = useState('');
  const [editError, setEditError] = useState(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const isSavingEditRef = useRef(false);
  const hasEditedPriceRef = useRef(false);

  // Delete confirm modal state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const isDeletingRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    getPrices()
      .then((rows) => {
        if (!mounted || !Array.isArray(rows)) return;
        const map = {};
        rows.forEach((r) => {
          map[`${r.product_name}__${r.color_name}`] = Number(r.don_gia || 0);
        });
        setPriceMap(map);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const fetchExports = useCallback(async () => {
    setListLoading(true);
    setListError(null);
    try {
      const res = await getExports({ page, search: searchTerm.trim() });
      setExportsData({
        count: res?.count ?? (Array.isArray(res) ? res.length : 0),
        next: res?.next || null,
        previous: res?.previous || null,
        results: Array.isArray(res?.results) ? res.results : Array.isArray(res) ? res : [],
      });
    } catch (err) {
      setListError(err?.message || 'Không thể tải danh sách phiếu xuất hàng.');
    } finally {
      setListLoading(false);
    }
  }, [page, searchTerm]);

  useEffect(() => {
    fetchExports();
  }, [fetchExports]);

  const createInitial = () => ({
    ngay_xuat: getTodayISO(),
    ma_hang: '',
    mau: '',
    so_luong_xuat: 0,
    don_gia: 0,
    ghi_chu: '',
  });

  const form = useWorkerForm({
    initialValues: createInitial(),
    validate: (values) => {
      const errs = {};
      if (!values.ngay_xuat) errs.ngay_xuat = 'Vui lòng chọn ngày xuất hàng.';
      if (!values.ma_hang) errs.ma_hang = 'Vui lòng chọn mã hàng.';
      if (!values.mau) errs.mau = 'Vui lòng chọn màu sắc.';
      if (!values.so_luong_xuat || Number(values.so_luong_xuat) < 1) {
        errs.so_luong_xuat = 'Số lượng xuất phải lớn hơn 0.';
      }
      return errs;
    },
    onSubmit: async (values) =>
      createExport({
        ngay_xuat: values.ngay_xuat,
        ma_hang: values.ma_hang,
        mau: values.mau,
        so_luong_xuat: Number(values.so_luong_xuat),
        don_gia: Number(values.don_gia || 0),
        ghi_chu: values.ghi_chu || '',
      }),
    onSuccess: async (res, values) => {
      setSuccessMsg(
        `Đã lưu phiếu xuất #${res?.id ?? ''}: ${values.so_luong_xuat} cái [${values.ma_hang} - ${values.mau}] — Tổng tiền: ${formatCurrency(res?.thanh_tien ?? Number(values.so_luong_xuat) * Number(values.don_gia || 0))}`
      );
      form.resetForm(createInitial());
      hasEditedPriceRef.current = false;
      setPage(1);
      await fetchExports();
    },
  });

  // Sync default unit price when product/color changes unless user manually edited don_gia
  const selectedKey = `${form.values.ma_hang}__${form.values.mau}`;
  useEffect(() => {
    hasEditedPriceRef.current = false;
  }, [selectedKey]);

  useEffect(() => {
    if (hasEditedPriceRef.current) return;
    if (form.values.ma_hang && form.values.mau) {
      const lookedUp = priceMap[selectedKey] ?? 0;
      form.setValues((prev) => ({ ...prev, don_gia: lookedUp }));
    } else {
      form.setValues((prev) => ({ ...prev, don_gia: 0 }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey, priceMap]);

  const previewTotal = useMemo(() => {
    const qty = Number(form.values.so_luong_xuat || 0);
    const price = Number(form.values.don_gia || 0);
    return qty * price;
  }, [form.values.so_luong_xuat, form.values.don_gia]);

  const openEditModal = (item) => {
    setEditItem(item);
    setEditNgayXuat(item.ngay_xuat || getTodayISO());
    setEditQty(item.so_luong_xuat || 0);
    setEditDonGia(item.don_gia || 0);
    setEditGhiChu(item.ghi_chu || '');
    setEditError(null);
    setIsSavingEdit(false);
    isSavingEditRef.current = false;
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editItem || isSavingEditRef.current || isSavingEdit) return;
    if (!editNgayXuat) {
      setEditError('Vui lòng chọn ngày xuất.');
      return;
    }
    if (!editQty || Number(editQty) < 1) {
      setEditError('Số lượng xuất phải lớn hơn 0.');
      return;
    }

    isSavingEditRef.current = true;
    setIsSavingEdit(true);
    setEditError(null);
    try {
      await updateExport(editItem.id, {
        ngay_xuat: editNgayXuat,
        so_luong_xuat: Number(editQty),
        don_gia: Number(editDonGia || 0),
        ghi_chu: editGhiChu,
      });
      setEditItem(null);
      setSuccessMsg(`Đã cập nhật phiếu xuất #${editItem.id}.`);
      await fetchExports();
    } catch (err) {
      setEditError(err?.data?.error || err?.data?.detail || err?.message || 'Không thể cập nhật phiếu xuất.');
    } finally {
      isSavingEditRef.current = false;
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeletingRef.current || isDeleting) return;
    isDeletingRef.current = true;
    setIsDeleting(true);
    try {
      await deleteExport(deleteTarget.id);
      setSuccessMsg(`Đã xóa phiếu xuất #${deleteTarget.id}.`);
      setDeleteTarget(null);
      if (exportsData.results.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await fetchExports();
      }
    } catch (err) {
      setListError(err?.data?.error || err?.message || 'Không thể xóa phiếu xuất.');
      setDeleteTarget(null);
    } finally {
      isDeletingRef.current = false;
      setIsDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil((exportsData.count || 0) / 20));

  return (
    <div className="acc-sub-container">
      <WorkerFormShell
        title="Kế Toán — Nhập Phiếu Xuất Hàng"
        subtitle="Lập phiếu xuất hàng & tự động tính thành tiền theo đơn giá"
        icon={
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#10b981"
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
        {successMsg && (
          <FormSuccessCard
            message={successMsg}
            onContinue={() => setSuccessMsg(null)}
            continueLabel="Đóng thông báo"
          />
        )}

        <FormErrorSummary
          error={form.submitError}
          fieldErrors={form.errors}
          onDismiss={form.clearErrors}
        />

        <form onSubmit={form.handleSubmit} noValidate>
          <div className="entry-section-header">Thông tin đợt xuất hàng</div>
          <div className="entry-grid grid-cols-3">
            <WorkerFormField
              label="Ngày xuất hàng"
              htmlFor="id_ngay_xuat"
              required
              error={form.errors.ngay_xuat}
            >
              <input
                type="date"
                id="id_ngay_xuat"
                name="ngay_xuat"
                className="entry-input-date"
                value={form.values.ngay_xuat}
                onChange={(e) => {
                  setSuccessMsg(null);
                  form.handleChange(e);
                }}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <ProductColorCascade
              selectedProduct={form.values.ma_hang}
              selectedColor={form.values.mau}
              onChangeProduct={(val) => {
                setSuccessMsg(null);
                form.setFieldValue('ma_hang', val);
              }}
              onChangeColor={(val) => {
                setSuccessMsg(null);
                form.setFieldValue('mau', val);
              }}
              productError={form.errors.ma_hang}
              colorError={form.errors.mau}
              disabled={form.isSubmitting}
              required
            />

            <WorkerFormField
              label="Số lượng xuất"
              htmlFor="id_so_luong_xuat"
              required
              error={form.errors.so_luong_xuat}
            >
              <WorkerNumberInput
                id="id_so_luong_xuat"
                name="so_luong_xuat"
                value={form.values.so_luong_xuat}
                onChange={(name, val) => {
                  setSuccessMsg(null);
                  form.handleNumberChange(name, val);
                }}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <div className="entry-form-group acc-span-2">
              <label htmlFor="id_ghi_chu" className="entry-label">
                Ghi chú (Khách hàng / Số chứng từ / Xe)
              </label>
              <input
                type="text"
                id="id_ghi_chu"
                name="ghi_chu"
                className="entry-input"
                placeholder="Nhập ghi chú..."
                value={form.values.ghi_chu}
                onChange={(e) => {
                  setSuccessMsg(null);
                  form.handleChange(e);
                }}
                disabled={form.isSubmitting}
              />
            </div>
          </div>

          <div className="acc-preview-box">
            <div className="acc-preview-item">
              <label htmlFor="id_don_gia_preview" className="acc-preview-lbl">
                Đơn giá xuất (VNĐ/cái)
              </label>
              <WorkerNumberInput
                id="id_don_gia_preview"
                name="don_gia"
                value={form.values.don_gia}
                onChange={(name, val) => {
                  hasEditedPriceRef.current = true;
                  setSuccessMsg(null);
                  form.handleNumberChange(name, val);
                }}
                disabled={form.isSubmitting}
              />
            </div>
            <div className="acc-preview-item">
              <span className="acc-preview-lbl">Số lượng xuất</span>
              <span className="acc-preview-val" style={{ color: '#2563eb' }}>
                {Number(form.values.so_luong_xuat || 0).toLocaleString('en-US')} cái
              </span>
            </div>
            <div className="acc-preview-item">
              <span className="acc-preview-lbl">Tổng Thành Tiền</span>
              <span className="acc-preview-total">{formatCurrency(previewTotal)}</span>
            </div>
          </div>

          <div className="entry-actions-row">
            <FormSubmitButton
              isSubmitting={form.isSubmitting}
              label="Lưu Phiếu Xuất Hàng"
              submittingLabel="Đang lưu phiếu..."
            />
            <button
              type="button"
              className="btn-entry-list"
              onClick={() => {
                form.resetForm(createInitial());
                setSuccessMsg(null);
              }}
              disabled={form.isSubmitting}
            >
              Làm mới biểu mẫu
            </button>
          </div>
        </form>

        {/* History Section */}
        <div className="entry-section-header" style={{ marginTop: '36px' }}>
          Lịch sử các đợt xuất hàng
        </div>

        <div className="acc-toolbar">
          <input
            type="text"
            className="acc-search-input"
            placeholder="Tìm theo mã hàng, màu sắc hoặc ghi chú..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
          />
          <span style={{ fontSize: '0.86rem', color: '#64748b' }}>
            Tổng: <strong>{exportsData.count}</strong> phiếu
          </span>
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
            Đang tải danh sách phiếu xuất hàng...
          </div>
        ) : exportsData.results.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '10px' }}>
            Chưa có phiếu xuất hàng nào phù hợp.
          </div>
        ) : (
          <>
            <div className="acc-desktop-table">
              <div className="acc-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Ngày xuất</th>
                      <th>Mã - Màu</th>
                      <th className="acc-num-col">Số lượng</th>
                      <th className="acc-num-col">Đơn giá</th>
                      <th className="acc-num-col">Thành tiền</th>
                      <th>Ghi chú</th>
                      <th>Người nhập</th>
                      <th style={{ textAlign: 'center' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exportsData.results.map((r) => (
                      <tr key={r.id}>
                        <td>{formatDateDisplay(r.ngay_xuat)}</td>
                        <td>
                          <strong>{r.ma_hang}</strong> — {r.mau}
                        </td>
                        <td className="acc-num-col" style={{ fontWeight: 700 }}>
                          {Number(r.so_luong_xuat || 0).toLocaleString('en-US')}
                        </td>
                        <td className="acc-num-col">{formatCurrency(r.don_gia)}</td>
                        <td className="acc-num-col" style={{ fontWeight: 800, color: '#15803d' }}>
                          {formatCurrency(r.thanh_tien)}
                        </td>
                        <td style={{ color: '#64748b' }}>{r.ghi_chu || '-'}</td>
                        <td>{r.nguoi_nhap_name || '-'}</td>
                        <td style={{ whiteSpace: 'nowrap', textAlign: 'center' }}>
                          <button
                            type="button"
                            className="acc-btn-sm"
                            style={{ marginRight: '6px' }}
                            onClick={() => openEditModal(r)}
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            className="acc-btn-sm danger"
                            onClick={() => setDeleteTarget(r)}
                          >
                            Xóa
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="acc-mobile-cards">
              {exportsData.results.map((r) => (
                <div key={r.id} className="acc-mobile-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>
                        {r.ma_hang} — {r.mau}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                        Ngày xuất: {formatDateDisplay(r.ngay_xuat)} • {r.nguoi_nhap_name || '-'}
                      </div>
                    </div>
                    <strong style={{ color: '#15803d' }}>{formatCurrency(r.thanh_tien)}</strong>
                  </div>
                  <div className="acc-mobile-grid">
                    <div>
                      <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Số lượng</div>
                      <strong>{Number(r.so_luong_xuat || 0).toLocaleString('en-US')}</strong>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Đơn giá</div>
                      <strong>{formatCurrency(r.don_gia)}</strong>
                    </div>
                  </div>
                  {r.ghi_chu && (
                    <div style={{ fontSize: '0.83rem', color: '#475569' }}>Ghi chú: {r.ghi_chu}</div>
                  )}
                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                    <button type="button" className="acc-btn-sm" onClick={() => openEditModal(r)}>
                      Sửa
                    </button>
                    <button type="button" className="acc-btn-sm danger" onClick={() => setDeleteTarget(r)}>
                      Xóa
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {(exportsData.next || exportsData.previous || exportsData.count > exportsData.results.length) && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <span style={{ fontSize: '0.86rem', color: '#475569' }}>
              Trang {page} / {totalPages}
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="acc-btn-sm"
                disabled={!exportsData.previous || listLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trước
              </button>
              <button
                type="button"
                className="acc-btn-sm"
                disabled={!exportsData.next || listLoading}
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
          className="acc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSavingEditRef.current) setEditItem(null);
          }}
        >
          <div className="acc-modal-card">
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.1rem', color: '#0f172a' }}>
              Sửa Phiếu Xuất #{editItem.id}
            </h3>
            <div style={{ fontSize: '0.88rem', color: '#475569', marginBottom: '14px' }}>
              <strong>
                {editItem.ma_hang} — {editItem.mau}
              </strong>
            </div>

            {editError && (
              <div className="entry-error-card" role="alert" style={{ marginBottom: '12px', padding: '10px 12px' }}>
                <span>{editError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEdit} noValidate>
              <div className="entry-form-group" style={{ marginBottom: '12px' }}>
                <label htmlFor="edit_ngay_xuat" className="entry-label">
                  Ngày xuất
                </label>
                <input
                  type="date"
                  id="edit_ngay_xuat"
                  className="entry-input-date"
                  value={editNgayXuat}
                  onChange={(e) => setEditNgayXuat(e.target.value)}
                  disabled={isSavingEdit}
                />
              </div>
              <div className="entry-form-group" style={{ marginBottom: '12px' }}>
                <label htmlFor="edit_qty" className="entry-label">
                  Số lượng xuất
                </label>
                <WorkerNumberInput
                  id="edit_qty"
                  name="edit_qty"
                  value={editQty}
                  onChange={(_, val) => setEditQty(val)}
                  disabled={isSavingEdit}
                />
              </div>
              <div className="entry-form-group" style={{ marginBottom: '12px' }}>
                <label htmlFor="edit_don_gia" className="entry-label">
                  Đơn giá (VNĐ)
                </label>
                <WorkerNumberInput
                  id="edit_don_gia"
                  name="edit_don_gia"
                  value={editDonGia}
                  onChange={(_, val) => setEditDonGia(val)}
                  disabled={isSavingEdit}
                />
              </div>
              <div className="entry-form-group" style={{ marginBottom: '12px' }}>
                <label htmlFor="edit_ghi_chu" className="entry-label">
                  Ghi chú
                </label>
                <input
                  type="text"
                  id="edit_ghi_chu"
                  className="entry-input"
                  value={editGhiChu}
                  onChange={(e) => setEditGhiChu(e.target.value)}
                  disabled={isSavingEdit}
                />
              </div>
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#15803d', marginBottom: '14px' }}>
                Thành tiền dự kiến: {formatCurrency(Number(editQty || 0) * Number(editDonGia || 0))}
              </div>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="acc-btn-sm"
                  onClick={() => setEditItem(null)}
                  disabled={isSavingEdit}
                >
                  Hủy
                </button>
                <button type="submit" className="acc-btn-primary" disabled={isSavingEdit}>
                  {isSavingEdit ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div
          className="acc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeletingRef.current) setDeleteTarget(null);
          }}
        >
          <div className="acc-modal-card">
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.08rem', color: '#0f172a' }}>
              Xác nhận xóa phiếu xuất
            </h3>
            <p style={{ fontSize: '0.9rem', color: '#475569', marginBottom: '16px' }}>
              Bạn có chắc chắn muốn xóa phiếu xuất <strong>#{deleteTarget.id}</strong> ({deleteTarget.ma_hang} — {deleteTarget.mau}, SL: {deleteTarget.so_luong_xuat})?
            </p>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="acc-btn-sm"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                Hủy
              </button>
              <button
                type="button"
                className="acc-btn-sm danger"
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

export default AccountingExportPage;
