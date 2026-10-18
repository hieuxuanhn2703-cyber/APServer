import React from 'react';

/**
 * Reusable Error Summary Banner for Worker Forms.
 * Displays top-level API errors, network errors, or non-field validation issues.
 * 
 * @param {Object} props
 * @param {string|null} props.error - General error message
 * @param {Object} [props.fieldErrors] - Optional field errors to list
 * @param {Function} [props.onDismiss] - Optional dismiss callback
 */
export function FormErrorSummary({ error, fieldErrors = {}, onDismiss = null }) {
  if (!error && (!fieldErrors || Object.keys(fieldErrors).length === 0)) {
    return null;
  }

  const fieldErrorEntries = Object.entries(fieldErrors || {});

  return (
    <div className="entry-error-card fade-in" role="alert">
      <div className="entry-error-header">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <span>{error || 'Có lỗi trong biểu mẫu, vui lòng kiểm tra lại.'}</span>
        {onDismiss && (
          <button
            type="button"
            className="entry-error-dismiss"
            onClick={onDismiss}
            aria-label="Đóng thông báo"
          >
            ×
          </button>
        )}
      </div>

      {fieldErrorEntries.length > 0 && (
        <ul className="entry-error-list">
          {fieldErrorEntries.map(([field, msg]) => (
            <li key={field}>
              <strong>{field}:</strong> {msg}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default FormErrorSummary;
