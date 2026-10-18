import React from 'react';
import { useAuth } from '../../hooks/useAuth';

/**
 * Shell layout container for worker data entry forms.
 * Replicates the visual identity of legacy .entry-card while embedding
 * authenticated user role awareness and server attribution notes.
 * 
 * @param {Object} props
 * @param {string} props.title - Form title (e.g. "Nhập Dữ Liệu Tổ Cắt")
 * @param {string} [props.subtitle] - Form subtitle
 * @param {React.ReactNode} [props.icon] - Leading icon
 * @param {React.ReactNode} [props.headerActions] - Optional buttons in header
 * @param {React.ReactNode} props.children - Form body content
 */
export function WorkerFormShell({
  title,
  subtitle,
  icon,
  headerActions,
  children,
}) {
  const { user } = useAuth();

  return (
    <div className="entry-card fade-in">
      <div className="entry-card-header">
        <div className="entry-card-title">
          {icon && <span className="entry-title-icon">{icon}</span>}
          <div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>
              {title}
            </div>
            {subtitle && (
              <div style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                {subtitle}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {headerActions}
          {user && (
            <div
              className="worker-user-pill"
              title="Người nhập được gán tự động từ tài khoản đăng nhập hiện tại"
            >
              <span className="worker-user-dot" />
              <span className="worker-user-name">{user.name || user.account}</span>
              <span className="worker-user-role">({user.role})</span>
            </div>
          )}
        </div>
      </div>

      <div className="entry-card-body">
        {children}
      </div>
    </div>
  );
}

export default WorkerFormShell;
