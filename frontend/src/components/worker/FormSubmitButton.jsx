import React from 'react';

/**
 * Submit Button for Worker Data Entry Forms.
 * Enforces:
 * - Disabled while isSubmitting to prevent accidental duplicate submissions
 * - Shows inline loading spinner and text while submitting
 * - Matches legacy .btn-entry-submit styling
 * 
 * @param {Object} props
 * @param {boolean} [props.isSubmitting=false]
 * @param {string} [props.label="Lưu dữ liệu"]
 * @param {string} [props.submittingLabel="Đang lưu dữ liệu..."]
 * @param {React.ReactNode} [props.icon]
 * @param {boolean} [props.disabled=false]
 * @param {string} [props.className]
 */
export function FormSubmitButton({
  isSubmitting = false,
  label = 'Lưu Dữ Liệu',
  submittingLabel = 'Đang lưu dữ liệu...',
  icon = null,
  disabled = false,
  className = '',
  ...rest
}) {
  return (
    <button
      type="submit"
      className={`btn-entry-submit ${className}`.trim()}
      disabled={disabled || isSubmitting}
      {...rest}
    >
      {isSubmitting ? (
        <>
          <span className="btn-spinner" aria-hidden="true" />
          <span>{submittingLabel}</span>
        </>
      ) : (
        <>
          {icon || (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          )}
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

export default FormSubmitButton;
