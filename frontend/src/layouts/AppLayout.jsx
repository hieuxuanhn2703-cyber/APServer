import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Topbar from '../components/layout/Topbar';

const ROUTE_TITLES = {
  '/': 'Tổng Quan Hệ Thống',
  '/dashboard': 'Báo Cáo Tổng Hợp Sản Xuất',
  '/working/to-cat': 'Báo Cáo Tổ Cắt',
  '/working/to-cat/danh-sach': 'Danh Sách Báo Cáo Tổ Cắt',
  '/working/san-xuat': 'Báo Cáo Sản Xuất',
  '/working/san-xuat/danh-sach': 'Danh Sách Báo Cáo Sản Xuất',
  '/working/kcs': 'Báo Cáo KCS',
  '/working/kcs/danh-sach': 'Danh Sách Báo Cáo KCS',
  '/working/hoan-thien': 'Báo Cáo Hoàn Thiện',
  '/working/hoan-thien/danh-sach': 'Danh Sách Báo Cáo Hoàn Thiện',
  '/working/ngoai-le': 'Trả Hàng Lỗi & Lấy Mẫu',
  '/inventory': 'Tổng Hợp Kho Vật Tư',
  '/inventory/nhap': 'Ghi Nhận Nhập Kho',
  '/inventory/lich-su-nhap': 'Lịch Sử Nhập Kho',
  '/inventory/lich-su-xuat': 'Lịch Sử Xuất Kho',
  '/accounting': 'Theo Dõi Doanh Thu & Xuất Hàng',
  '/accounting/xuat-hang': 'Nhập Xuất Hàng',
  '/accounting/don-gia': 'Quản Lý Đơn Giá',
  '/accounting/bao-cao-to-xuong': 'Doanh Thu Tổ / Xưởng',
  '/config': 'Quản Lý Mã Hàng',
  '/manage-accounts': 'Quản Lý Tài Khoản',
  '/change-password': 'Đổi Mật Khẩu',
};

export function AppLayout() {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('pm_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const location = useLocation();
  const currentTitle = ROUTE_TITLES[location.pathname] || 'May An Phát';

  // Toggle sidebar depending on screen size
  const handleToggleSidebar = () => {
    if (window.innerWidth <= 1024) {
      setIsMobileOpen((prev) => !prev);
    } else {
      setIsCollapsed((prev) => {
        const next = !prev;
        try {
          localStorage.setItem('pm_sidebar_collapsed', String(next));
        } catch {}
        return next;
      });
    }
  };

  const handleCloseSidebar = () => {
    setIsMobileOpen(false);
  };

  // Close mobile drawer on route change
  useEffect(() => {
    setIsMobileOpen(false);
  }, [location.pathname]);

  // Prevent body scrolling when mobile drawer is open
  useEffect(() => {
    if (isMobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileOpen]);

  const isSidebarOpen = isMobileOpen || !isCollapsed;

  return (
    <div className="app-wrapper">
      {/* Mobile Drawer Backdrop */}
      <div
        className={`sidebar-backdrop ${isMobileOpen ? 'active' : ''}`}
        onClick={handleCloseSidebar}
        aria-hidden="true"
      />

      {/* Sidebar Navigation */}
      <Sidebar
        isOpen={isMobileOpen}
        isCollapsed={isCollapsed}
        onCloseSidebar={handleCloseSidebar}
      />

      {/* Main Content Area */}
      <div className="main-wrapper">
        <Topbar
          onToggleSidebar={handleToggleSidebar}
          isSidebarOpen={isSidebarOpen}
          title={currentTitle}
        />
        <main className="main-content" id="mainContent">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AppLayout;
