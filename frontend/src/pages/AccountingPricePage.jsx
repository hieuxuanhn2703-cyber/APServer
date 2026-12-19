import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { WorkerFormShell, FormSuccessCard, FormErrorSummary } from '../components/worker';
import { getPrices, updatePrice } from '../api/accounting';
import './AccountingSubPages.css';

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('en-US')} đ`;

const parsePositiveInt = (raw) => {
  const digits = String(raw ?? '').replace(/[^0-9]/g, '');
  return digits === '' ? 0 : parseInt(digits, 10);
};

export function AccountingPricePage() {
  const [rows, setRows] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [savingRowId, setSavingRowId] = useState(null);
  const [isBulkSaving, setIsBulkSaving] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const bulkLockRef = useRef(false);
  const singleLockRef = useRef(false);

  const loadPrices = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getPrices();
      const list = Array.isArray(data) ? data : [];
      setRows(list);
      const initialDrafts = {};
      list.forEach((item) => {
        initialDrafts[item.id] = {
          don_gia: Number(item.don_gia || 0),
          gia_cm: Number(item.gia_cm || 0),
        };
      });
      setDrafts(initialDrafts);
    } catch (err) {
      setError(err?.message || 'Không thể tải bảng đơn giá.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPrices();
  }, [loadPrices]);

  const handleDraftChange = (id, field, rawValue) => {
    const val = parsePositiveInt(rawValue);
    setSuccessMsg(null);
    setError(null);
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || { don_gia: 0, gia_cm: 0 }),
        [field]: val,
      },
    }));
  };

  const handleSaveSingle = async (row) => {
    if (singleLockRef.current || savingRowId !== null || bulkLockRef.current) return;
    const draft = drafts[row.id] || { don_gia: row.don_gia, gia_cm: row.gia_cm };
    singleLockRef.current = true;
    setSavingRowId(row.id);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await updatePrice(row.id, {
        don_gia: Number(draft.don_gia || 0),
        gia_cm: Number(draft.gia_cm || 0),
      });
      setRows((prev) => prev.map((r) => (r.id === row.id ? updated : r)));
      setDrafts((prev) => ({
        ...prev,
        [row.id]: {
          don_gia: Number(updated.don_gia || 0),
          gia_cm: Number(updated.gia_cm || 0),
        },
      }));
      setSuccessMsg(
        `Đã lưu bảng giá [${row.product_name} - ${row.color_name}]: Đơn giá ${formatCurrency(updated.don_gia)} | Giá CM ${formatCurrency(updated.gia_cm)}`
      );
    } catch (err) {
      setError(err?.data?.error || err?.message || 'Không thể lưu đơn giá.');
    } finally {
      singleLockRef.current = false;
      setSavingRowId(null);
    }
  };

  const changedRows = useMemo(() => {
    return rows.filter((row) => {
      const draft = drafts[row.id];
      if (!draft) return false;
      return (
        Number(draft.don_gia) !== Number(row.don_gia || 0) ||
        Number(draft.gia_cm) !== Number(row.gia_cm || 0)
      );
    });
  }, [rows, drafts]);

  const handleSaveAll = async () => {
    if (bulkLockRef.current || isBulkSaving) return;
    if (changedRows.length === 0) {
      setSuccessMsg('Dữ liệu bảng giá đã được cập nhật đồng bộ.');
      return;
    }

    bulkLockRef.current = true;
    setIsBulkSaving(true);
    setError(null);
    setSuccessMsg(null);

    const updatedMap = {};
    try {
      for (const row of changedRows) {
        const draft = drafts[row.id];
        const updated = await updatePrice(row.id, {
          don_gia: Number(draft.don_gia || 0),
          gia_cm: Number(draft.gia_cm || 0),
        });
        updatedMap[row.id] = updated;
      }

      setSuccessMsg(`Đã lưu thành công bảng giá cho ${changedRows.length} mặt hàng.`);
    } catch (err) {
      setError(err?.data?.error || err?.message || 'Có lỗi xảy ra khi lưu hàng loạt bảng giá.');
    } finally {
      if (Object.keys(updatedMap).length > 0) {
        setRows((prev) => prev.map((r) => updatedMap[r.id] || r));
      }
      bulkLockRef.current = false;
      setIsBulkSaving(false);
    }
  };

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        (r.product_name || '').toLowerCase().includes(q) ||
        (r.color_name || '').toLowerCase().includes(q)
    );
  }, [rows, searchTerm]);

  return (
    <div className="acc-sub-container">
      <WorkerFormShell
        title="Kế Toán — Quản Lý Đơn Giá & Giá CM"
        subtitle="Thiết lập Đơn giá xuất hàng và Giá CM (VNĐ/cái) cho từng mã hàng và màu sắc"
        icon={
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10"></circle>
            <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"></path>
            <path d="M12 6v2m0 8v2"></path>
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

        <div className="acc-toolbar">
          <input
            type="text"
            className="acc-search-input"
            placeholder="Tìm theo mã hàng hoặc màu sắc..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <button
            type="button"
            className="acc-btn-primary"
            onClick={handleSaveAll}
            disabled={isBulkSaving || isLoading}
          >
            {isBulkSaving
              ? 'Đang lưu tất cả...'
              : `Lưu Tất Cả Thay Đổi${changedRows.length > 0 ? ` (${changedRows.length})` : ''}`}
          </button>
        </div>

        {isLoading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
            Đang tải bảng đơn giá...
          </div>
        ) : filteredRows.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '10px' }}>
            Không tìm thấy mặt hàng nào phù hợp.
          </div>
        ) : (
          <>
            <div className="acc-desktop-table">
              <div className="acc-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Mã hàng</th>
                      <th>Màu sắc</th>
                      <th className="acc-num-col">Số lượng ĐH</th>
                      <th className="acc-num-col">Đơn giá (VNĐ)</th>
                      <th className="acc-num-col" style={{ color: '#7c3aed' }}>
                        Giá CM (VNĐ)
                      </th>
                      <th className="acc-num-col">Tổng giá trị ĐH</th>
                      <th>Cập nhật bởi</th>
                      <th style={{ textAlign: 'center' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((row) => {
                      const draft = drafts[row.id] || {
                        don_gia: row.don_gia || 0,
                        gia_cm: row.gia_cm || 0,
                      };
                      const totalOrderValue = Number(row.quantity || 0) * Number(draft.don_gia || 0);
                      const isRowSaving = savingRowId === row.id;
                      return (
                        <tr key={row.id}>
                          <td>
                            <strong>{row.product_name}</strong>
                          </td>
                          <td>{row.color_name}</td>
                          <td className="acc-num-col" style={{ fontWeight: 700 }}>
                            {Number(row.quantity || 0).toLocaleString('en-US')}
                          </td>
                          <td className="acc-num-col">
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={`Đơn giá ${row.product_name} ${row.color_name}`}
                              className="acc-price-input"
                              value={draft.don_gia}
                              onChange={(e) => handleDraftChange(row.id, 'don_gia', e.target.value)}
                              disabled={isBulkSaving || isRowSaving}
                            />
                          </td>
                          <td className="acc-num-col">
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={`Giá CM ${row.product_name} ${row.color_name}`}
                              className="acc-price-input"
                              value={draft.gia_cm}
                              onChange={(e) => handleDraftChange(row.id, 'gia_cm', e.target.value)}
                              disabled={isBulkSaving || isRowSaving}
                            />
                          </td>
                          <td className="acc-num-col" style={{ fontWeight: 800, color: '#15803d' }}>
                            {formatCurrency(totalOrderValue)}
                          </td>
                          <td>{row.updated_by_name || '-'}</td>
                          <td style={{ textAlign: 'center' }}>
                            <button
                              type="button"
                              className="acc-btn-sm"
                              onClick={() => handleSaveSingle(row)}
                              disabled={isBulkSaving || isRowSaving}
                            >
                              {isRowSaving ? 'Đang lưu...' : 'Lưu'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="acc-mobile-cards">
              {filteredRows.map((row) => {
                const draft = drafts[row.id] || {
                  don_gia: row.don_gia || 0,
                  gia_cm: row.gia_cm || 0,
                };
                const totalOrderValue = Number(row.quantity || 0) * Number(draft.don_gia || 0);
                const isRowSaving = savingRowId === row.id;
                return (
                  <div key={row.id} className="acc-mobile-card" style={{ borderLeftColor: '#f59e0b' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>
                          {row.product_name} — {row.color_name}
                        </div>
                        <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                          SL ĐH: {Number(row.quantity || 0).toLocaleString('en-US')} • Cập nhật bởi: {row.updated_by_name || '-'}
                        </div>
                      </div>
                      <strong style={{ color: '#15803d', fontSize: '0.92rem' }}>
                        {formatCurrency(totalOrderValue)}
                      </strong>
                    </div>

                    <div className="acc-mobile-grid">
                      <div>
                        <label className="entry-label" style={{ fontSize: '0.78rem' }}>
                          Đơn giá (VNĐ)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          className="entry-input"
                          value={draft.don_gia}
                          onChange={(e) => handleDraftChange(row.id, 'don_gia', e.target.value)}
                          disabled={isBulkSaving || isRowSaving}
                        />
                      </div>
                      <div>
                        <label className="entry-label" style={{ fontSize: '0.78rem', color: '#7c3aed' }}>
                          Giá CM (VNĐ)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          className="entry-input"
                          value={draft.gia_cm}
                          onChange={(e) => handleDraftChange(row.id, 'gia_cm', e.target.value)}
                          disabled={isBulkSaving || isRowSaving}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      className="acc-btn-sm"
                      onClick={() => handleSaveSingle(row)}
                      disabled={isBulkSaving || isRowSaving}
                    >
                      {isRowSaving ? 'Đang lưu...' : 'Lưu'}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </WorkerFormShell>
    </div>
  );
}

export default AccountingPricePage;
