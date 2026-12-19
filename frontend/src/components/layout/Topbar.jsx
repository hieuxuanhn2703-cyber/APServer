import React from 'react';
import { useAuth } from '../../hooks/useAuth';

const ROLE_LABELS = {
  PREMIUM: 'Quản trị viên',
  QUAN_LY: 'Quản lý',
  KE_TOAN: 'Kế toán',
  KHO: 'Kho',
  NHA_CAT: 'Nhà cắt',
  BASIC: 'Sản xuất',
  KCS: 'KCS',
  HOAN_THIEN: 'Hoàn thiện',
};

export function Topbar({ onToggleSidebar, isSidebarOpen = true, title = 'Tổng Quan Hệ Thống' }) {
  const { user } = useAuth();

  return (
    <header className="top-bar">
      <div className="topbar-left">
        <button
          type="button"
          className="sidebar-toggle-btn"
          onClick={onToggleSidebar}
          aria-label="Thu gọn hoặc mở rộng thanh điều hướng"
          aria-controls="appSidebar"
          aria-expanded={isSidebarOpen}
          title="Thu gọn/Mở rộng menu"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
        <h1 className="page-title">{title}</h1>
      </div>

      <div className="topbar-right">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
          <span style={{ color: 'var(--text-muted)' }}>Xin chào,</span>
          <strong>{user?.name || user?.account}</strong>
          <span className="user-role-badge" style={{ margin: 0 }}>
            {ROLE_LABELS[user?.role] || user?.role || 'Nhân viên'}
          </span>
        </div>
      </div>
    </header>
  );
}

export default Topbar;
