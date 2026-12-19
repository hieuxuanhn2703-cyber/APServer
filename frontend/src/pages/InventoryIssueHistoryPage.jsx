import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRoles } from '../hooks/useRoles';
import {
  WorkerFormShell,
  WorkerNumberInput,
  FormErrorSummary,
  FormSuccessCard,
} from '../components/worker';
import { getIssues, getIssueFilterOptions, updateIssue, deleteIssue } from '../api/inventory';
import ExcelColumnFilter from '../components/common/ExcelColumnFilter';
import './InventorySubPages.css';

const formatDateDisplay = (isoDate) => {
  if (!isoDate) return '-';
  const parts = String(isoDate).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate;
};

export function InventoryIssueHistoryPage() {
  const { hasAnyRole } = useRoles();
  const canEdit = hasAnyRole(['PREMIUM', 'QUAN_LY', 'KE_TOAN']);
  const canDelete = hasAnyRole(['PREMIUM', 'QUAN_LY']);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [columnFilters, setColumnFilters] = useState({
    ma_hang: [],
    mau: [],
    ten_vat_tu: [],
    don_vi: [],
    nguoi_nhan: [],
    nguoi_xuat_name: [],
  });
  const [filterOptions, setFilterOptions] = useState({});
  const [page, setPage] = useState(1);
  const donVi = columnFilters.don_vi.length === 1 ? columnFilters.don_vi[0] : '';

  const [data, setData] = useState({ count: 0, next: null, previous: null, results: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Edit modal
  const [editItem, setEditItem] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [editError, setEditError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const isDeletingRef = useRef(false);

  const fetchList = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const commonFilters = {
        start_date: startDate,
        end_date: endDate,
        ma_hang: columnFilters.ma_hang,
        mau: columnFilters.mau,
        ten_vat_tu: columnFilters.ten_vat_tu,
        don_vi: columnFilters.don_vi,
        nguoi_nhan: columnFilters.nguoi_nhan,
        nguoi_xuat_name: columnFilters.nguoi_xuat_name,
      };
      const [res, optsRes] = await Promise.all([
        getIssues({
          ...commonFilters,
          page,
          search: search.trim(),
        }),
        getIssueFilterOptions(commonFilters),
      ]);
      setData({
        count: res?.count ?? (Array.isArray(res) ? res.length : 0),
        next: res?.next || null,
        previous: res?.previous || null,
        results: Array.isArray(res?.results) ? res.results : Array.isArray(res) ? res : [],
      });
      setFilterOptions(optsRes?.columns || {});
    } catch (err) {
      setError(err?.message || 'Không thể tải lịch sử xuất kho.');
    } finally {
      setIsLoading(false);
    }
  }, [page, startDate, endDate, search, columnFilters]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const handleColumnFilterChange = (colKey, values) => {
    setColumnFilters((prev) => ({
      ...prev,
      [colKey]: Array.isArray(values) ? values : [],
    }));
    setPage(1);
  };

  const handleResetFilters = () => {
    setStartDate('');
    setEndDate('');
    setSearch('');
    setColumnFilters({
      ma_hang: [],
      mau: [],
      ten_vat_tu: [],
      don_vi: [],
      nguoi_nhan: [],
      nguoi_xuat_name: [],
    });
    setPage(1);
  };

  const renderFilterHeader = (label, colKey) => (
    <span className="th-filter-wrap">
      <span>{label}</span>
      <ExcelColumnFilter
        title={label}
        options={filterOptions[colKey]?.options || []}
        selected={filterOptions[colKey]?.selected || columnFilters[colKey] || []}
        onApply={(vals) => handleColumnFilterChange(colKey, vals)}
        onClear={() => handleColumnFilterChange(colKey, [])}
      />
    </span>
  );

  const openEdit = (item) => {
    setEditItem(item);
    setEditForm({
      ngay_xuat: item.ngay_xuat || '',
      ma_hang: item.ma_hang || '',
      mau: item.mau || '',
      ten_vat_tu: item.ten_vat_tu || '',
      so_luong_kien: item.so_luong_kien ?? 0,
      don_vi: item.don_vi || 'm',
      so_luong: item.so_luong ?? '',
      nguoi_nhan: item.nguoi_nhan || '',
    });
    setEditError(null);
    setIsSaving(false);
    isSavingRef.current = false;
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editItem || isSavingRef.current || isSaving) return;

    const qty = parseFloat(editForm.so_luong);
    if (isNaN(qty) || qty <= 0) {
      setEditError('Số lượng phải lớn hơn 0.');
      return;
    }
    if (editForm.don_vi === 'chiếc' && !Number.isInteger(qty)) {
      setEditError("Số lượng phải là số nguyên khi đơn vị là 'chiếc'.");
      return;
    }
    if (!editForm.nguoi_nhan || !editForm.nguoi_nhan.trim()) {
      setEditError('Vui lòng nhập người nhận.');
      return;
    }

    isSavingRef.current = true;
    setIsSaving(true);
    setEditError(null);
    try {
      await updateIssue(editItem.id, {
        ngay_xuat: editForm.ngay_xuat,
        ma_hang: editForm.ma_hang,
        mau: editForm.mau,
        ten_vat_tu: editForm.ten_vat_tu,
        so_luong_kien: Number(editForm.so_luong_kien || 0),
        don_vi: editForm.don_vi,
        so_luong: qty,
        nguoi_nhan: editForm.nguoi_nhan.trim(),
      });
      setEditItem(null);
      setSuccessMsg(`Đã cập nhật phiếu xuất kho #${editItem.id}.`);
      await fetchList();
    } catch (err) {
      const msg =
        err?.data?.so_luong?.[0] ||
        err?.data?.error ||
        err?.data?.detail ||
        err?.message ||
        'Không thể cập nhật phiếu xuất kho.';
      setEditError(msg);
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeletingRef.current || isDeleting) return;
    isDeletingRef.current = true;
    setIsDeleting(true);
    try {
      await deleteIssue(deleteTarget.id);
      setSuccessMsg(`Đã xóa phiếu xuất kho #${deleteTarget.id}.`);
      setDeleteTarget(null);
      if (data.results.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await fetchList();
      }
    } catch (err) {
      setError(err?.data?.error || err?.message || 'Không thể xóa phiếu xuất kho.');
      setDeleteTarget(null);
    } finally {
      isDeletingRef.current = false;
      setIsDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil((data.count || 0) / 20));

  return (
    <div className="inv-sub-container">
      <WorkerFormShell
        title="Lịch Sử Xuất Kho Nguyên Vật Liệu"
        subtitle="Tra cứu toàn bộ các đợt xuất kho và lịch sử điều chỉnh"
        icon={
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#7c3aed"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10"></circle>
            <polyline points="12 6 12 12 16 14"></polyline>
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

        <div className="inv-filter-bar">
          <div className="inv-filter-field">
            <label htmlFor="iss_start_date">Từ ngày</label>
            <input
              type="date"
              id="iss_start_date"
              className="entry-input-date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="inv-filter-field">
            <label htmlFor="iss_end_date">Đến ngày</label>
            <input
              type="date"
              id="iss_end_date"
              className="entry-input-date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="inv-filter-field">
            <label htmlFor="iss_search">Tìm kiếm (Mã / Màu / Vật tư / Người nhận)</label>
            <input
              type="text"
              id="iss_search"
              className="entry-input"
              placeholder="Nhập từ khóa..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="inv-filter-field" style={{ maxWidth: '150px' }}>
            <label htmlFor="iss_don_vi">Đơn vị</label>
            <select
              id="iss_don_vi"
              className="entry-select"
              value={donVi}
              onChange={(e) => {
                handleColumnFilterChange('don_vi', e.target.value ? [e.target.value] : []);
              }}
            >
              <option value="">-- Tất cả --</option>
              <option value="m">m</option>
              <option value="y">y</option>
              <option value="chiếc">chiếc</option>
            </select>
          </div>

          <div>
            <button type="button" className="inv-btn-sm" style={{ height: '40px' }} onClick={handleResetFilters}>
              Đặt lại
            </button>
          </div>
        </div>

        {isLoading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
            Đang tải lịch sử xuất kho...
          </div>
        ) : data.results.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '10px' }}>
            Chưa có phiếu xuất kho nào phù hợp.
          </div>
        ) : (
          <>
            <div className="inv-desktop-table">
              <div className="inv-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Ngày xuất</th>
                      <th>{renderFilterHeader('Mã hàng', 'ma_hang')}</th>
                      <th>{renderFilterHeader('Màu', 'mau')}</th>
                      <th>{renderFilterHeader('Tên vật tư', 'ten_vat_tu')}</th>
                      <th className="inv-num-col">S.L kiện</th>
                      <th className="inv-num-col">Số lượng</th>
                      <th>{renderFilterHeader('Đơn vị', 'don_vi')}</th>
                      <th>{renderFilterHeader('Người nhận', 'nguoi_nhan')}</th>
                      <th>{renderFilterHeader('Người xuất', 'nguoi_xuat_name')}</th>
                      {(canEdit || canDelete) && <th style={{ textAlign: 'center' }}>Thao tác</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {data.results.map((item) => (
                      <tr key={item.id}>
                        <td>{formatDateDisplay(item.ngay_xuat)}</td>
                        <td>
                          <strong>{item.ma_hang}</strong>
                        </td>
                        <td>{item.mau}</td>
                        <td>{item.ten_vat_tu}</td>
                        <td className="inv-num-col">{item.so_luong_kien}</td>
                        <td className="inv-num-col" style={{ fontWeight: 700, color: '#7c3aed' }}>
                          {item.so_luong}
                        </td>
                        <td>
                          <span className="inv-unit-badge">{item.don_vi}</span>
                        </td>
                        <td>
                          <strong>{item.nguoi_nhan}</strong>
                        </td>
                        <td>{item.nguoi_xuat?.name || item.nguoi_xuat?.account || '-'}</td>
                        {(canEdit || canDelete) && (
                          <td style={{ whiteSpace: 'nowrap', textAlign: 'center' }}>
                            {canEdit && (
                              <button
                                type="button"
                                className="inv-btn-sm"
                                style={canDelete ? { marginRight: '6px' } : undefined}
                                onClick={() => openEdit(item)}
                              >
                                Sửa
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                className="inv-btn-sm danger"
                                onClick={() => setDeleteTarget(item)}
                              >
                                Xóa
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="inv-mobile-cards">
              {data.results.map((item) => (
                <div key={item.id} className="inv-mobile-card issue">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>
                        {item.ma_hang} — {item.mau}
                      </div>
                      <div style={{ fontSize: '0.84rem', color: '#475569' }}>{item.ten_vat_tu}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                        {formatDateDisplay(item.ngay_xuat)} • Nhận: <strong>{item.nguoi_nhan}</strong>
                      </div>
                    </div>
                    <span className="inv-unit-badge">{item.don_vi}</span>
                  </div>
                  <div className="inv-mobile-grid">
                    <div>
                      <div style={{ fontSize: '0.76rem', color: '#64748b' }}>S.L kiện</div>
                      <strong>{item.so_luong_kien}</strong>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Số lượng</div>
                      <strong style={{ color: '#7c3aed' }}>
                        {item.so_luong} {item.don_vi}
                      </strong>
                    </div>
                  </div>
                  {(canEdit || canDelete) && (
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                      {canEdit && (
                        <button type="button" className="inv-btn-sm" onClick={() => openEdit(item)}>
                          Sửa
                        </button>
                      )}
                      {canDelete && (
                        <button type="button" className="inv-btn-sm danger" onClick={() => setDeleteTarget(item)}>
                          Xóa
                        </button>
                      )}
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
                className="inv-btn-sm"
                disabled={!data.previous || isLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trước
              </button>
              <button
                type="button"
                className="inv-btn-sm"
                disabled={!data.next || isLoading}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </WorkerFormShell>

      {editItem && (
        <div
          className="inv-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSavingRef.current) setEditItem(null);
          }}
        >
          <div className="inv-modal-card">
            <h3 style={{ margin: '0 0 12px 0', fontSize: '1.08rem', color: '#0f172a' }}>
              Sửa Phiếu Xuất Kho #{editItem.id}
            </h3>
            {editError && (
              <div className="entry-error-card" role="alert" style={{ marginBottom: '12px', padding: '10px 12px' }}>
                <span>{editError}</span>
              </div>
            )}
            <form onSubmit={handleSaveEdit} noValidate>
              <div className="entry-form-group" style={{ marginBottom: '10px' }}>
                <label className="entry-label">Ngày xuất</label>
                <input
                  type="date"
                  className="entry-input-date"
                  value={editForm.ngay_xuat}
                  onChange={(e) => setEditForm((p) => ({ ...p, ngay_xuat: e.target.value }))}
                  disabled={isSaving}
                />
              </div>
              <div className="entry-grid grid-cols-2" style={{ marginBottom: '10px' }}>
                <div className="entry-form-group">
                  <label className="entry-label">Mã hàng</label>
                  <input
                    type="text"
                    className="entry-input"
                    value={editForm.ma_hang}
                    onChange={(e) => setEditForm((p) => ({ ...p, ma_hang: e.target.value }))}
                    disabled={isSaving}
                  />
                </div>
                <div className="entry-form-group">
                  <label className="entry-label">Màu sắc</label>
                  <input
                    type="text"
                    className="entry-input"
                    value={editForm.mau}
                    onChange={(e) => setEditForm((p) => ({ ...p, mau: e.target.value }))}
                    disabled={isSaving}
                  />
                </div>
              </div>
              <div className="entry-form-group" style={{ marginBottom: '10px' }}>
                <label className="entry-label">Tên vật tư</label>
                <input
                  type="text"
                  className="entry-input"
                  value={editForm.ten_vat_tu}
                  onChange={(e) => setEditForm((p) => ({ ...p, ten_vat_tu: e.target.value }))}
                  disabled={isSaving}
                />
              </div>
              <div className="entry-form-group" style={{ marginBottom: '10px' }}>
                <label className="entry-label">Người nhận</label>
                <input
                  type="text"
                  className="entry-input"
                  value={editForm.nguoi_nhan}
                  onChange={(e) => setEditForm((p) => ({ ...p, nguoi_nhan: e.target.value }))}
                  disabled={isSaving}
                />
              </div>
              <div className="entry-grid grid-cols-3" style={{ marginBottom: '14px' }}>
                <div className="entry-form-group">
                  <label className="entry-label">S.L kiện</label>
                  <WorkerNumberInput
                    id="edit_iss_kien"
                    name="so_luong_kien"
                    value={editForm.so_luong_kien}
                    onChange={(_, val) => setEditForm((p) => ({ ...p, so_luong_kien: val }))}
                    disabled={isSaving}
                  />
                </div>
                <div className="entry-form-group">
                  <label className="entry-label">Đơn vị</label>
                  <select
                    className="entry-select"
                    value={editForm.don_vi}
                    onChange={(e) => setEditForm((p) => ({ ...p, don_vi: e.target.value }))}
                    disabled={isSaving}
                  >
                    <option value="m">m</option>
                    <option value="y">y</option>
                    <option value="chiếc">chiếc</option>
                  </select>
                </div>
                <div className="entry-form-group">
                  <label className="entry-label">Số lượng</label>
                  <input
                    type="number"
                    className="entry-input"
                    min="0"
                    step={editForm.don_vi === 'chiếc' ? '1' : '0.01'}
                    value={editForm.so_luong}
                    onChange={(e) => setEditForm((p) => ({ ...p, so_luong: e.target.value }))}
                    disabled={isSaving}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="inv-btn-sm"
                  onClick={() => setEditItem(null)}
                  disabled={isSaving}
                >
                  Hủy
                </button>
                <button type="submit" className="inv-btn-primary" disabled={isSaving}>
                  {isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="inv-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeletingRef.current) setDeleteTarget(null);
          }}
        >
          <div className="inv-modal-card">
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.08rem', color: '#0f172a' }}>
              Xác nhận xóa phiếu xuất kho
            </h3>
            <p style={{ fontSize: '0.9rem', color: '#475569', marginBottom: '16px' }}>
              Bạn có chắc chắn muốn xóa phiếu xuất <strong>#{deleteTarget.id}</strong> ({deleteTarget.ten_vat_tu} — {deleteTarget.ma_hang})?
            </p>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="inv-btn-sm"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                Hủy
              </button>
              <button
                type="button"
                className="inv-btn-sm danger"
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

export default InventoryIssueHistoryPage;
