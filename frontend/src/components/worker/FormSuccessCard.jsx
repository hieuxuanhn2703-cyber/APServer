import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Success message card for Worker Data Entry.
 * Mirrors legacy .entry-success-card with options to continue entry or view lists.
 * 
 * @param {Object} props
 * @param {string} [props.message="Đã lưu dữ liệu thành công!"]
 * @param {Function} [props.onContinue] - Handler to reset and enter next record
 * @param {string} [props.continueLabel="Tiếp tục nhập liệu"]
 * @param {string} [props.secondaryLabel] - Optional secondary link label
 * @param {string} [props.secondaryTo] - Optional secondary route path
 * @param {React.ReactNode} [props.extraActions] - Optional extra action buttons (e.g. view list link)
 */
export function FormSuccessCard({
  message = 'Đã lưu dữ liệu thành công!',
  onContinue = null,
  continueLabel = 'Tiếp tục nhập liệu mới',
  secondaryLabel = null,
  secondaryTo = null,
  extraActions = null,
}) {
  return (
    <div className="entry-success-card fade-in" role="status">
      <div className="entry-success-header">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
          <polyline points="22 4 12 14.01 9 11.01"></polyline>
        </svg>
        <span>{message}</span>
      </div>

      <div className="entry-success-buttons">
        {onContinue && (
          <button
            type="button"
            className="btn-success-view-list"
            onClick={onContinue}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            {continueLabel}
          </button>
        )}
        {secondaryTo && secondaryLabel && (
          <Link to={secondaryTo} className="btn-entry-list" style={{ minHeight: '40px' }}>
            {secondaryLabel}
          </Link>
        )}
        {extraActions}
      </div>
    </div>
  );
}

export default FormSuccessCard;
