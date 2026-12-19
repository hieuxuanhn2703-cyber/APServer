import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useRoles } from '../hooks/useRoles';
import Unauthorized from '../components/common/Unauthorized';

import {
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
  getProductionFilterOptions,
  exportProductionExcel,
} from '../api/working';

import ProductionDashboardHeader from '../components/production/ProductionDashboardHeader';
import ProductionDashboardNav, { PRODUCTION_TABS } from '../components/production/ProductionDashboardNav';
import ProductionFilterBar from '../components/production/ProductionFilterBar';
import OrderTrackingTable from '../components/production/OrderTrackingTable';
import StageSummaryCards from '../components/production/StageSummaryCards';
import ProductionActivityTable from '../components/production/ProductionActivityTable';

import './ProductionDashboard.css';

export function ProductionDashboardPage() {
  const { user } = useAuth();
  const { hasAnyRole } = useRoles();
  const [searchParams, setSearchParams] = useSearchParams();

  // Role authorization check: PREMIUM, QUAN_LY, KE_TOAN
  const isAuthorized = hasAnyRole(['PREMIUM', 'QUAN_LY', 'KE_TOAN']);

  // URL state
  const activeTab = searchParams.get('tab') || 'tracking';
  const selectedMaHangs = useMemo(() => searchParams.getAll('ma_hang').filter(Boolean), [searchParams]);
  const selectedMaus = useMemo(() => searchParams.getAll('mau').filter(Boolean), [searchParams]);
  const selectedNguoiNhaps = useMemo(() => searchParams.getAll('nguoi_nhap_name').filter(Boolean), [searchParams]);
  const selectedXuongs = useMemo(() => searchParams.getAll('xuong').filter(Boolean), [searchParams]);
  const selectedTos = useMemo(() => searchParams.getAll('to').filter(Boolean), [searchParams]);
  const selectedMaHang = selectedMaHangs.length === 1 ? selectedMaHangs[0] : '';
  const selectedMau = selectedMaus.length === 1 ? selectedMaus[0] : '';
  const startDate = searchParams.get('start_date') || '';
  const endDate = searchParams.get('end_date') || '';
  const currentPage = parseInt(searchParams.get('page') || '1', 10);

  // Component State
  const [productsList, setProductsList] = useState([]);
  const [trackingData, setTrackingData] = useState([]);
  const [summaryData, setSummaryData] = useState([]);
  const [activityData, setActivityData] = useState([]);
  const [activityTotalCount, setActivityTotalCount] = useState(0);
  const [filterOptions, setFilterOptions] = useState({});

  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const isExportingRef = useRef(false);
  const [error, setError] = useState(null);

  // Sync state helpers
  const updateQueryParam = useCallback(
    (key, value) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (value) {
          next.set(key, value);
        } else {
          next.delete(key);
        }
        if (key !== 'page') {
          next.delete('page'); // Reset page when filters change
        }
        return next;
      });
    },
    [setSearchParams]
  );

  const handleColumnFilterChange = useCallback(
    (colKey, values) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete(colKey);
        if (Array.isArray(values)) {
          values.forEach((v) => {
            if (v) next.append(colKey, v);
          });
        }
        next.delete('page');
        return next;
      });
    },
    [setSearchParams]
  );

  const handleTabChange = (newTab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams();
      next.set('tab', newTab);
      return next;
    });
  };

  const handleResetFilters = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams();
      const currentTab = prev.get('tab');
      if (currentTab) next.set('tab', currentTab);
      return next;
    });
  };

  // Load product catalog for filters
  useEffect(() => {
    if (!isAuthorized) return;
    let isMounted = true;

    async function loadCatalog() {
      try {
        const products = await getProductsConfig();
        if (isMounted && Array.isArray(products)) {
          setProductsList(products);
        }
      } catch {
        // Fallback: options will still work from manual inputs
      }
    }

    loadCatalog();
    return () => {
      isMounted = false;
    };
  }, [isAuthorized]);

  const activeFiltersPayload = useMemo(() => {
    const payload = {};
    if (selectedMaHangs.length > 0) payload.ma_hang = selectedMaHangs;
    if (selectedMaus.length > 0) payload.mau = selectedMaus;
    if (activeTab !== 'tracking') {
      if (selectedNguoiNhaps.length > 0) payload.nguoi_nhap_name = selectedNguoiNhaps;
      if (activeTab === 'process' || activeTab === 'kcs') {
        if (selectedXuongs.length > 0) payload.xuong = selectedXuongs;
        if (selectedTos.length > 0) payload.to = selectedTos;
      }
      if (startDate) payload.start_date = startDate;
      if (endDate) payload.end_date = endDate;
    }
    return payload;
  }, [
    activeTab,
    selectedMaHangs,
    selectedMaus,
    selectedNguoiNhaps,
    selectedXuongs,
    selectedTos,
    startDate,
    endDate,
  ]);

  // Main Data Fetcher
  const fetchData = useCallback(
    async (showLoading = true) => {
      if (!isAuthorized) return;

      if (showLoading) setIsLoading(true);
      setError(null);

      try {
        const filterPayload = { ...activeFiltersPayload };

        if (activeTab === 'tracking') {
          // Fetch Order Tracking Matrix + cascading filter options
          const [data, optsRes] = await Promise.all([
            getTrackingDashboard({
              ma_hang: selectedMaHangs,
              mau: selectedMaus,
            }),
            getProductionFilterOptions('tracking', filterPayload),
          ]);
          setTrackingData(Array.isArray(data) ? data : []);
          setFilterOptions(optsRes?.columns || {});
        } else {
          // Stage tabs: Cut, Process, KCS, Finishing
          let summaryPromise;
          let activityPromise;

          const reportParams = {
            ...filterPayload,
            page: currentPage,
          };

          if (activeTab === 'cut') {
            summaryPromise = getCutDashboard(filterPayload);
            activityPromise = getCutReports(reportParams);
          } else if (activeTab === 'process') {
            summaryPromise = getProcessDashboard(filterPayload);
            activityPromise = getProcessReports(reportParams);
          } else if (activeTab === 'kcs') {
            summaryPromise = getKcsDashboard(filterPayload);
            activityPromise = getKcsReports(reportParams);
          } else if (activeTab === 'finishing') {
            summaryPromise = getFinishingDashboard(filterPayload);
            activityPromise = getFinishingReports(reportParams);
          }

          const [summaryRes, activityRes, optsRes] = await Promise.all([
            summaryPromise,
            activityPromise,
            getProductionFilterOptions(activeTab, filterPayload),
          ]);

          setSummaryData(Array.isArray(summaryRes) ? summaryRes : []);
          setFilterOptions(optsRes?.columns || {});

          if (activityRes && activityRes.results) {
            setActivityData(activityRes.results);
            setActivityTotalCount(activityRes.count || 0);
          } else if (Array.isArray(activityRes)) {
            setActivityData(activityRes);
            setActivityTotalCount(activityRes.length);
          } else {
            setActivityData([]);
            setActivityTotalCount(0);
          }
        }
      } catch (err) {
        setError(err.message || 'Không thể tải dữ liệu báo cáo sản xuất.');
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthorized, activeTab, activeFiltersPayload, selectedMaHangs, selectedMaus, currentPage]
  );

  useEffect(() => {
    fetchData(true);
  }, [fetchData]);

  const handleExportExcel = async () => {
    if (isExportingRef.current || isExporting) return;
    isExportingRef.current = true;
    setIsExporting(true);
    try {
      await exportProductionExcel(activeTab, activeFiltersPayload);
    } catch (err) {
      setError(err?.message || 'Không thể xuất file Excel. Vui lòng thử lại.');
    } finally {
      isExportingRef.current = false;
      setIsExporting(false);
    }
  };

  // If role is unauthorized, render Unauthorized component
  if (!isAuthorized) {
    return <Unauthorized />;
  }

  const hasExtraFilters =
    selectedMaHangs.length > 1 ||
    selectedMaus.length > 1 ||
    selectedNguoiNhaps.length > 0 ||
    selectedXuongs.length > 0 ||
    selectedTos.length > 0;

  const currentTabObj = PRODUCTION_TABS.find((t) => t.id === activeTab) || PRODUCTION_TABS[0];

  return (
    <div className="prod-page-container">
      {/* Header */}
      <ProductionDashboardHeader
        title={activeTab === 'tracking' ? 'Báo Cáo Sản Xuất — Theo Dõi Đơn Hàng' : `Báo Cáo Sản Xuất — ${currentTabObj.label}`}
        subtitle="Tiến độ chi tiết từng công đoạn theo Mã hàng & Màu sắc"
        onRefresh={() => fetchData(true)}
        isLoading={isLoading}
        onExport={handleExportExcel}
        isExporting={isExporting}
      />

      {/* Main Card with Navigation & Filters */}
      <div className="prod-card">
        {/* Navigation Tabs */}
        <ProductionDashboardNav
          activeTab={activeTab}
          onTabChange={handleTabChange}
        />

        {/* Filters */}
        <ProductionFilterBar
          maHang={selectedMaHang}
          setMaHang={(val) => updateQueryParam('ma_hang', val)}
          mau={selectedMau}
          setMau={(val) => updateQueryParam('mau', val)}
          startDate={startDate}
          setStartDate={(val) => updateQueryParam('start_date', val)}
          endDate={endDate}
          setEndDate={(val) => updateQueryParam('end_date', val)}
          productsList={productsList}
          showDateFilters={activeTab !== 'tracking'}
          hasExtraFilters={hasExtraFilters}
          onResetFilters={handleResetFilters}
        />

        {/* Error State */}
        {error && (
          <div className="prod-error-state">
            <span className="prod-error-icon">⚠️</span>
            <h4>Đã xảy ra lỗi khi tải dữ liệu</h4>
            <p>{error}</p>
            <button
              type="button"
              className="prod-btn prod-btn-primary"
              onClick={() => fetchData(true)}
            >
              Thử lại
            </button>
          </div>
        )}

        {/* Tab 1: Order Tracking Matrix */}
        {!error && activeTab === 'tracking' && (
          <OrderTrackingTable
            data={trackingData}
            isLoading={isLoading}
            filterOptions={filterOptions}
            onColumnFilterChange={handleColumnFilterChange}
          />
        )}

        {/* Tabs 2-5: Stage Dashboards with Summary & Cumulative Activity */}
        {!error && activeTab !== 'tracking' && (
          <>
            {/* KPI Summary Cards */}
            <StageSummaryCards
              stage={activeTab}
              summaryData={summaryData}
            />

            {/* Detailed Activity Table with Running Totals */}
            <ProductionActivityTable
              stage={activeTab}
              reports={activityData}
              totalCount={activityTotalCount}
              currentPage={currentPage}
              pageSize={20}
              onPageChange={(page) => updateQueryParam('page', page)}
              isLoading={isLoading}
              filterOptions={filterOptions}
              onColumnFilterChange={handleColumnFilterChange}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default ProductionDashboardPage;
