import React from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useRoles } from '../../hooks/useRoles';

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

export function Sidebar({ isOpen, isCollapsed, onCloseSidebar }) {
  const { user, logout } = useAuth();
  const { hasAnyRole } = useRoles();
  const navigate = useNavigate();
  const location = useLocation();

  const dashboardTab = new URLSearchParams(location.search).get('tab');
  const isDashboardCutActive = location.pathname === '/dashboard' && dashboardTab !== 'tracking';
  const isDashboardTrackingActive = location.pathname === '/dashboard' && dashboardTab === 'tracking';

  // Role visibility checks (UX convenience only; Django DRF permissions remain authoritative)
  const canSeeDashboard = hasAnyRole(['PREMIUM', 'QUAN_LY', 'KE_TOAN']);
  const canSeeExceptionOverview = hasAnyRole(['PREMIUM', 'QUAN_LY']);
  const canSeeAccounting = hasAnyRole(['PREMIUM', 'KE_TOAN']);
  const canSeeProcess = hasAnyRole(['QUAN_LY', 'BASIC']);
  const canSeeCut = hasAnyRole(['QUAN_LY', 'NHA_CAT']);
  const canSeeKcs = hasAnyRole(['QUAN_LY', 'KCS']);
  const canSeeFinishing = hasAnyRole(['QUAN_LY', 'HOAN_THIEN']);
  const canSeeException = hasAnyRole(['HOAN_THIEN']);
  const canSeeInventory = hasAnyRole(['PREMIUM', 'QUAN_LY', 'KE_TOAN', 'KHO']);
  const canCreateInventoryReceipt = hasAnyRole(['KHO', 'QUAN_LY']);
  const canSeeConfig = hasAnyRole(['PREMIUM', 'QUAN_LY', 'KE_TOAN']);
  const canSeeAccounts = hasAnyRole(['PREMIUM']);

  // Keyboard accessibility: Close drawer on Escape when open
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCloseSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCloseSidebar]);

  const handleLogout = () => {
    if (onCloseSidebar) onCloseSidebar();
    logout();
    navigate('/login', { replace: true, state: null });
  };

  const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : 'U';

  return (
    <aside
      className={`app-sidebar ${isCollapsed ? 'collapsed' : ''} ${isOpen ? 'open' : ''}`}
      id="appSidebar"
      role="navigation"
      aria-label="Điều hướng chính"
    >
      {/* Brand Header */}
      <div className="sidebar-brand">
        <div className="brand-logo-wrap" aria-hidden="true">
          🏭
        </div>
        <div className="brand-text">
          <span className="brand-name">MAY AN PHÁT</span>
          <span className="brand-badge">Hệ Thống Sản Xuất</span>
        </div>
        <button
          type="button"
          className="sidebar-close-btn"
          onClick={onCloseSidebar}
          aria-label="Đóng menu"
        >
          ✕
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="sidebar-nav">
        {/* Báo Cáo Tổng Hợp */}
        {canSeeDashboard && (
          <div className="nav-section">
            <span className="nav-section-title">Báo Cáo Tổng Hợp</span>
            <NavLink
              to="/dashboard?tab=cut"
              className={() => `nav-item ${isDashboardCutActive ? 'active' : ''}`}
              onClick={onCloseSidebar}
            >
              <span className="nav-icon">📊</span>
              <span className="nav-label">Tổng hợp dữ liệu</span>
            </NavLink>
            <NavLink
              to="/dashboard?tab=tracking"
              className={() => `nav-item ${isDashboardTrackingActive ? 'active' : ''}`}
              onClick={onCloseSidebar}
            >
              <span className="nav-icon">📈</span>
              <span className="nav-label">Theo dõi Đơn hàng</span>
            </NavLink>
            {canSeeExceptionOverview && (
              <NavLink
                to="/working/ngoai-le"
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={onCloseSidebar}
              >
                <span className="nav-icon">↩️</span>
                <span className="nav-label">Trả hàng lỗi & Lấy mẫu</span>
              </NavLink>
            )}
          </div>
        )}

        {/* Quy Trình Sản Xuất */}
        {(canSeeCut || canSeeProcess || canSeeKcs || canSeeFinishing || canSeeException) && (
          <div className="nav-section">
            <span className="nav-section-title">Quy Trình Sản Xuất</span>
            {canSeeCut && (
              <NavLink
                to="/working/to-cat"
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={onCloseSidebar}
              >
                <span className="nav-icon">✂️</span>
                <span className="nav-label">Báo Cáo Tổ Cắt</span>
              </NavLink>
            )}
            {canSeeProcess && (
              <NavLink
                to="/working/san-xuat"
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={onCloseSidebar}
              >
                <span className="nav-icon">🧵</span>
                <span className="nav-label">Báo Cáo Sản Xuất</span>
              </NavLink>
            )}
            {canSeeKcs && (
              <NavLink
                to="/working/kcs"
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={onCloseSidebar}
              >
                <span className="nav-icon">🛡️</span>
                <span className="nav-label">Báo Cáo KCS</span>
              </NavLink>
            )}
            {canSeeFinishing && (
              <NavLink
                to="/working/hoan-thien"
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={onCloseSidebar}
              >
                <span className="nav-icon">📦</span>
                <span className="nav-label">Báo Cáo Hoàn Thiện</span>
              </NavLink>
            )}
            {canSeeException && (
              <NavLink
                to="/working/ngoai-le"
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={onCloseSidebar}
              >
                <span className="nav-icon">↩️</span>
                <span className="nav-label">Trả Hàng / Lấy Mẫu</span>
              </NavLink>
            )}
          </div>
        )}

        {/* Kho Vật Tư */}
        {canSeeInventory && (
          <div className="nav-section">
            <span className="nav-section-title">Kho Vật Tư</span>
            <NavLink
              to="/inventory"
              end
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onCloseSidebar}
            >
              <span className="nav-icon">📦</span>
              <span className="nav-label">Tổng Hợp Kho</span>
            </NavLink>
            <NavLink
              to="/inventory/lich-su-nhap"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onCloseSidebar}
            >
              <span className="nav-icon">📥</span>
              <span className="nav-label">Lịch Sử Nhập Kho</span>
            </NavLink>
            <NavLink
              to="/inventory/lich-su-xuat"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onCloseSidebar}
            >
              <span className="nav-icon">📤</span>
              <span className="nav-label">Lịch Sử Xuất Kho</span>
            </NavLink>
            {canCreateInventoryReceipt && (
              <NavLink
                to="/inventory/nhap"
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={onCloseSidebar}
              >
                <span className="nav-icon">➕</span>
                <span className="nav-label">Ghi Nhận Nhập Kho</span>
              </NavLink>
            )}
          </div>
        )}

        {/* Kế Toán & Tài Chính */}
        {canSeeAccounting && (
          <div className="nav-section">
            <span className="nav-section-title">Kế Toán & Tài Chính</span>
            <NavLink
              to="/accounting"
              end
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onCloseSidebar}
            >
              <span className="nav-icon">💰</span>
              <span className="nav-label">Theo dõi Doanh thu & Xuất hàng</span>
            </NavLink>
            <NavLink
              to="/accounting/xuat-hang"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onCloseSidebar}
            >
              <span className="nav-icon">🚚</span>
              <span className="nav-label">Nhập Xuất Hàng</span>
            </NavLink>
            <NavLink
              to="/accounting/don-gia"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onCloseSidebar}
            >
              <span className="nav-icon">🏷️</span>
              <span className="nav-label">Quản lý Đơn Giá</span>
            </NavLink>
            <NavLink
              to="/accounting/bao-cao-to-xuong"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onCloseSidebar}
            >
              <span className="nav-icon">📈</span>
              <span className="nav-label">Doanh Thu Tổ / Xưởng</span>
            </NavLink>
          </div>
        )}

        {/* Hệ Thống & Quản Trị */}
        {(canSeeConfig || canSeeAccounts) && (
          <div className="nav-section">
            <span className="nav-section-title">Hệ Thống & Quản Trị</span>
            {canSeeConfig && (
              <NavLink
                to="/config"
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={onCloseSidebar}
              >
                <span className="nav-icon">🏷️</span>
                <span className="nav-label">Quản lý Mã hàng</span>
              </NavLink>
            )}
            {canSeeAccounts && (
              <NavLink
                to="/manage-accounts"
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={onCloseSidebar}
              >
                <span className="nav-icon">👥</span>
                <span className="nav-label">Quản lý Tài khoản</span>
              </NavLink>
            )}
          </div>
        )}
      </nav>

      {/* Footer Profile & Logout */}
      <div className="sidebar-footer">
        <div className="user-card">
          <div className="user-avatar">{userInitial}</div>
          <div className="user-info">
            <span className="user-name" title={user?.name}>
              {user?.name || user?.account || 'Người dùng'}
            </span>
            <span className="user-role-badge">
              {ROLE_LABELS[user?.role] || user?.role || 'Sản xuất'}
            </span>
          </div>
        </div>

        <div className="user-quick-actions">
          <NavLink
            to="/change-password"
            className={({ isActive }) => `quick-action-btn ${isActive ? 'active' : ''}`}
            onClick={onCloseSidebar}
            title="Đổi mật khẩu"
          >
            <span>Đổi MK</span>
          </NavLink>
          <button
            type="button"
            className="quick-action-btn logout-btn"
            onClick={handleLogout}
            title="Đăng xuất khỏi hệ thống"
          >
            <span>Đăng xuất</span>
          </button>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
