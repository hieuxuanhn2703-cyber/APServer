import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { WorkerFormShell, FormErrorSummary } from '../components/worker';
import { getTeamRevenue } from '../api/accounting';
import './AccountingSubPages.css';

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('en-US')} VNĐ`;
const formatNumber = (val) => Number(val || 0).toLocaleString('en-US');

const formatDateDisplay = (isoDate) => {
  if (!isoDate) return '-';
  const parts = String(isoDate).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate;
};

export function AccountingTeamRevenuePage() {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [tuNgay, setTuNgay] = useState('');
  const [denNgay, setDenNgay] = useState('');
  const [xuong, setXuong] = useState('');
  const [to, setTo] = useState('');
  const [maHang, setMaHang] = useState('');
  const [activePreset, setActivePreset] = useState('this_month');

  // Tabs & expandable daily group cards
  const [activeTab, setActiveTab] = useState('daily');
  const [collapsedGroups, setCollapsedGroups] = useState({});

  const loadData = useCallback(async (params = {}, syncDates = true) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getTeamRevenue(params);
      setData(res);
      if (syncDates) {
        setTuNgay(res?.tu_ngay || '');
        setDenNgay(res?.den_ngay || '');
      }
    } catch (err) {
      setError(err?.message || 'Không thể tải báo cáo doanh thu Tổ / Xưởng.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData({}, true);
  }, [loadData]);

  const handleQuickPreset = (preset) => {
    setActivePreset(preset);
    if (preset === 'this_month') {
      const thang = data?.thang_hien_tai_str || '';
      loadData(
        {
          thang,
          xuong,
          to,
          ma_hang: maHang,
        },
        true
      );
    } else if (preset === 'last_month') {
      const thang = data?.thang_truoc_str || '';
      loadData(
        {
          thang,
          xuong,
          to,
          ma_hang: maHang,
        },
        true
      );
    } else {
      setTuNgay('');
      setDenNgay('');
      loadData(
        {
          allTime: true,
          xuong,
          to,
          ma_hang: maHang,
        },
        false
      );
    }
  };

  const handleApplyFilter = (e) => {
    e.preventDefault();
    setActivePreset('custom');
    const isAllTime = !tuNgay && !denNgay;
    loadData(
      {
        tu_ngay: tuNgay,
        den_ngay: denNgay,
        xuong,
        to,
        ma_hang: maHang,
        allTime: isAllTime,
      },
      false
    );
  };

  const handleResetFilter = () => {
    setXuong('');
    setTo('');
    setMaHang('');
    setActivePreset('this_month');
    loadData({}, true);
  };

  const toggleGroup = (key) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const dailyGroups = data?.daily_team_groups || [];
  const teamSummaryList = data?.team_summary_list || [];
  const dateSummaryList = data?.date_summary_list || [];

  return (
    <div className="acc-sub-container">
      <WorkerFormShell
        title="Báo Cáo Doanh Thu Tổ / Xưởng Theo Ngày"
        subtitle="Tính toán số tiền làm được = Sản lượng Ra Chuyền × Giá CM mã hàng"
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
            <line x1="12" y1="20" x2="12" y2="10"></line>
            <line x1="18" y1="20" x2="18" y2="4"></line>
            <line x1="6" y1="20" x2="6" y2="16"></line>
          </svg>
        }
      >
        <FormErrorSummary error={error} fieldErrors={{}} onDismiss={() => setError(null)} />

        {/* Filter Card */}
        <div className="acc-filter-card">
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
            <button
              type="button"
              className={`acc-btn-sm ${activePreset === 'this_month' ? 'active-preset' : ''}`}
              onClick={() => handleQuickPreset('this_month')}
            >
              Tháng này
            </button>
            <button
              type="button"
              className={`acc-btn-sm ${activePreset === 'last_month' ? 'active-preset' : ''}`}
              onClick={() => handleQuickPreset('last_month')}
            >
              Tháng trước
            </button>
            <button
              type="button"
              className={`acc-btn-sm ${activePreset === 'all' ? 'active-preset' : ''}`}
              onClick={() => handleQuickPreset('all')}
            >
              Toàn bộ
            </button>
          </div>

          <form onSubmit={handleApplyFilter} className="acc-filter-row">
            <div className="acc-filter-field">
              <label htmlFor="rev_tu_ngay">Từ ngày</label>
              <input
                type="date"
                id="rev_tu_ngay"
                className="entry-input-date"
                value={tuNgay}
                onChange={(e) => setTuNgay(e.target.value)}
              />
            </div>

            <div className="acc-filter-field">
              <label htmlFor="rev_den_ngay">Đến ngày</label>
              <input
                type="date"
                id="rev_den_ngay"
                className="entry-input-date"
                value={denNgay}
                onChange={(e) => setDenNgay(e.target.value)}
              />
            </div>

            <div className="acc-filter-field">
              <label htmlFor="rev_xuong">Xưởng</label>
              <select
                id="rev_xuong"
                className="entry-select"
                value={xuong}
                onChange={(e) => setXuong(e.target.value)}
              >
                <option value="">-- Tất cả Xưởng --</option>
                {(data?.all_xuong || []).map((x) => (
                  <option key={x} value={x}>
                    Xưởng {x}
                  </option>
                ))}
              </select>
            </div>

            <div className="acc-filter-field">
              <label htmlFor="rev_to">Tổ</label>
              <select
                id="rev_to"
                className="entry-select"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              >
                <option value="">-- Tất cả Tổ --</option>
                {(data?.all_to || []).map((t) => (
                  <option key={t} value={t}>
                    Tổ {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="acc-filter-field">
              <label htmlFor="rev_ma_hang">Mã hàng</label>
              <select
                id="rev_ma_hang"
                className="entry-select"
                value={maHang}
                onChange={(e) => setMaHang(e.target.value)}
              >
                <option value="">-- Tất cả Mã --</option>
                {(data?.all_products || []).map((p) => (
                  <option key={p.id || p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="submit" className="acc-btn-primary" disabled={isLoading}>
                Áp dụng
              </button>
              <button type="button" className="acc-btn-sm" style={{ height: '40px' }} onClick={handleResetFilter}>
                Đặt lại
              </button>
            </div>
          </form>
        </div>

        {/* KPI Cards */}
        <div className="acc-kpi-grid">
          <div className="acc-kpi-card purple">
            <span className="acc-kpi-title">Tổng Doanh Thu CM</span>
            <span className="acc-kpi-value" style={{ color: '#7c3aed' }}>
              {formatCurrency(data?.kpi_tong_tien)}
            </span>
            <span className="acc-kpi-sub">
              Kỳ: {data?.ky_thang_label || '-'} ({data?.kpi_so_ngay_sx ?? 0} ngày SX)
            </span>
          </div>

          <div className="acc-kpi-card cyan">
            <span className="acc-kpi-title">Tổng Sản Lượng Ra Chuyền</span>
            <span className="acc-kpi-value" style={{ color: '#0891b2' }}>
              {formatNumber(data?.kpi_tong_ra_chuyen)} cái
            </span>
            <span className="acc-kpi-sub">Sản lượng hoàn thành ra khỏi chuyền</span>
          </div>

          <div className="acc-kpi-card amber">
            <span className="acc-kpi-title">Số Tổ Hoạt Động</span>
            <span className="acc-kpi-value" style={{ color: '#d97706' }}>
              {formatNumber(data?.kpi_so_to)} tổ
            </span>
            <span className="acc-kpi-sub">{dailyGroups.length} ca làm việc tổ/ngày</span>
          </div>

          <div className="acc-kpi-card emerald">
            <span className="acc-kpi-title">Bình Quân / Ngày</span>
            <span className="acc-kpi-value" style={{ color: '#15803d' }}>
              {formatCurrency(data?.kpi_tien_bq_ngay)}
            </span>
            <span className="acc-kpi-sub">Doanh thu toàn xưởng / ngày làm việc</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="acc-tabs-bar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'daily'}
            className={`acc-tab-btn ${activeTab === 'daily' ? 'active' : ''}`}
            onClick={() => setActiveTab('daily')}
          >
            Chi tiết theo Ngày & Tổ ({dailyGroups.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'team'}
            className={`acc-tab-btn ${activeTab === 'team' ? 'active' : ''}`}
            onClick={() => setActiveTab('team')}
          >
            Tổng hợp theo Tổ / Xưởng ({teamSummaryList.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'date'}
            className={`acc-tab-btn ${activeTab === 'date' ? 'active' : ''}`}
            onClick={() => setActiveTab('date')}
          >
            Tổng hợp theo Ngày ({dateSummaryList.length})
          </button>
        </div>

        {isLoading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
            Đang tải dữ liệu doanh thu...
          </div>
        ) : (
          <>
            {/* Tab 1: Daily & Team Groups */}
            {activeTab === 'daily' && (
              <div>
                {dailyGroups.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '10px' }}>
                    Không tìm thấy dữ liệu ra chuyền phù hợp.
                  </div>
                ) : (
                  dailyGroups.map((g, idx) => {
                    const gKey = `${g.ngay_lam_viec}_${g.xuong}_${g.to}_${idx}`;
                    const isCollapsed = Boolean(collapsedGroups[gKey]);
                    return (
                      <div key={gKey} className="acc-daily-group-card">
                        <div className="acc-daily-group-header" onClick={() => toggleGroup(gKey)}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <strong>{formatDateDisplay(g.ngay_lam_viec)}</strong>
                            <span>
                              • Xưởng {g.xuong || '-'} — Tổ {g.to || '-'}
                            </span>
                            {g.so_luong_ld > 0 && (
                              <span style={{ fontSize: '0.82rem', color: '#475569' }}>
                                ({g.so_luong_ld} LĐ)
                              </span>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.88rem', fontWeight: 700 }}>
                              SL: {formatNumber(g.tong_ra_chuyen)} cái
                            </span>
                            <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#15803d' }}>
                              {formatCurrency(g.tong_tien)}
                            </span>
                            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                              {isCollapsed ? 'Mở rộng ▾' : 'Thu gọn ▴'}
                            </span>
                          </div>
                        </div>

                        {!isCollapsed && (
                          <div className="acc-table-wrap" style={{ border: 'none', borderRadius: 0 }}>
                            <table>
                              <thead>
                                <tr>
                                  <th>STT</th>
                                  <th>Mã hàng</th>
                                  <th>Màu sắc</th>
                                  <th className="acc-num-col">SL Ra Chuyền</th>
                                  <th className="acc-num-col">Giá CM</th>
                                  <th className="acc-num-col">Thành tiền</th>
                                </tr>
                              </thead>
                              <tbody>
                                {(g.items || []).map((item, i) => (
                                  <tr key={`${item.ma_hang}_${item.mau}_${i}`}>
                                    <td>{i + 1}</td>
                                    <td>
                                      <strong>{item.ma_hang}</strong>
                                    </td>
                                    <td>{item.mau}</td>
                                    <td className="acc-num-col" style={{ fontWeight: 700 }}>
                                      {formatNumber(item.so_luong)}
                                    </td>
                                    <td className="acc-num-col">
                                      {item.has_price ? (
                                        <span style={{ color: '#6d28d9', fontWeight: 700 }}>
                                          {formatNumber(item.gia_cm)} đ
                                        </span>
                                      ) : (
                                        <Link to="/accounting/don-gia" className="acc-badge-missing">
                                          Chưa có giá CM
                                        </Link>
                                      )}
                                    </td>
                                    <td className="acc-num-col" style={{ fontWeight: 800, color: '#1e40af' }}>
                                      {formatCurrency(item.thanh_tien)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Tab 2: Team Summary */}
            {activeTab === 'team' && (
              <div>
                {teamSummaryList.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '10px' }}>
                    Chưa có dữ liệu tổng hợp theo tổ.
                  </div>
                ) : (
                  <>
                    <div className="acc-desktop-table">
                      <div className="acc-table-wrap">
                        <table>
                          <thead>
                            <tr>
                              <th>STT</th>
                              <th>Xưởng</th>
                              <th>Tổ</th>
                              <th className="acc-num-col">Số ngày SX</th>
                              <th className="acc-num-col">Số mã hàng</th>
                              <th className="acc-num-col">Tổng SL Ra Chuyền</th>
                              <th className="acc-num-col">Tổng tiền</th>
                              <th className="acc-num-col">Bình quân / ngày</th>
                            </tr>
                          </thead>
                          <tbody>
                            {teamSummaryList.map((ts, idx) => (
                              <tr key={`${ts.xuong}_${ts.to}_${idx}`}>
                                <td>{idx + 1}</td>
                                <td>Xưởng {ts.xuong || '-'}</td>
                                <td>
                                  <strong>Tổ {ts.to || '-'}</strong>
                                </td>
                                <td className="acc-num-col">{ts.so_ngay_sx} ngày</td>
                                <td className="acc-num-col">{ts.so_ma_hang} mã</td>
                                <td className="acc-num-col" style={{ fontWeight: 700 }}>
                                  {formatNumber(ts.tong_ra_chuyen)} cái
                                </td>
                                <td className="acc-num-col" style={{ fontWeight: 800, color: '#15803d' }}>
                                  {formatCurrency(ts.tong_tien)}
                                </td>
                                <td className="acc-num-col" style={{ fontWeight: 700, color: '#1e40af' }}>
                                  {formatCurrency(ts.tien_bq_ngay)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="acc-mobile-cards">
                      {teamSummaryList.map((ts, idx) => (
                        <div key={`${ts.xuong}_${ts.to}_${idx}`} className="acc-mobile-card" style={{ borderLeftColor: '#7c3aed' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong>
                              Xưởng {ts.xuong || '-'} — Tổ {ts.to || '-'}
                            </strong>
                            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
                              {ts.so_ngay_sx} ngày • {ts.so_ma_hang} mã
                            </span>
                          </div>
                          <div className="acc-mobile-grid">
                            <div>
                              <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Tổng Ra Chuyền</div>
                              <strong>{formatNumber(ts.tong_ra_chuyen)} cái</strong>
                            </div>
                            <div>
                              <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Bình quân / ngày</div>
                              <strong>{formatCurrency(ts.tien_bq_ngay)}</strong>
                            </div>
                          </div>
                          <div style={{ fontWeight: 800, color: '#15803d', textAlign: 'right' }}>
                            Doanh thu: {formatCurrency(ts.tong_tien)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Tab 3: Date Summary */}
            {activeTab === 'date' && (
              <div>
                {dateSummaryList.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '10px' }}>
                    Chưa có dữ liệu tổng hợp theo ngày.
                  </div>
                ) : (
                  <>
                    <div className="acc-desktop-table">
                      <div className="acc-table-wrap">
                        <table>
                          <thead>
                            <tr>
                              <th>STT</th>
                              <th>Ngày làm việc</th>
                              <th className="acc-num-col">Số tổ hoạt động</th>
                              <th className="acc-num-col">Tổng SL Ra Chuyền</th>
                              <th className="acc-num-col">Tổng tiền làm được</th>
                            </tr>
                          </thead>
                          <tbody>
                            {dateSummaryList.map((ds, idx) => (
                              <tr key={`${ds.ngay_lam_viec}_${idx}`}>
                                <td>{idx + 1}</td>
                                <td>
                                  <strong>{formatDateDisplay(ds.ngay_lam_viec)}</strong>
                                </td>
                                <td className="acc-num-col">{ds.so_to_hoat_dong} tổ</td>
                                <td className="acc-num-col" style={{ fontWeight: 700 }}>
                                  {formatNumber(ds.tong_ra_chuyen)} cái
                                </td>
                                <td className="acc-num-col" style={{ fontWeight: 800, color: '#15803d' }}>
                                  {formatCurrency(ds.tong_tien)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="acc-mobile-cards">
                      {dateSummaryList.map((ds, idx) => (
                        <div key={`${ds.ngay_lam_viec}_${idx}`} className="acc-mobile-card" style={{ borderLeftColor: '#0891b2' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong>{formatDateDisplay(ds.ngay_lam_viec)}</strong>
                            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
                              {ds.so_to_hoat_dong} tổ hoạt động
                            </span>
                          </div>
                          <div className="acc-mobile-grid">
                            <div>
                              <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Tổng Ra Chuyền</div>
                              <strong>{formatNumber(ds.tong_ra_chuyen)} cái</strong>
                            </div>
                            <div>
                              <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Doanh thu</div>
                              <strong style={{ color: '#15803d' }}>{formatCurrency(ds.tong_tien)}</strong>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </WorkerFormShell>
    </div>
  );
}

export default AccountingTeamRevenuePage;
