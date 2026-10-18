import React from 'react';

/**
 * Standard field wrapper for worker form controls.
 * Displays label, required indicator (*), and field-level validation errors.
 * 
 * @param {Object} props
 * @param {string} props.label - Field label
 * @param {string} [props.htmlFor] - ID of target input
 * @param {boolean} [props.required=false] - Whether field is required
 * @param {string} [props.error] - Field-level error message
 * @param {string} [props.hint] - Optional helper text
 * @param {React.ReactNode} props.children - Input or control element
 */
export function WorkerFormField({
  label,
  htmlFor,
  required = false,
  error = null,
  hint = null,
  children,
}) {
  return (
    <div className="entry-form-group">
      {label && (
        <label htmlFor={htmlFor} className="entry-label">
          {label} {required && <span style={{ color: '#ef4444' }}>(*)</span>}
        </label>
      )}
      {children}
      {hint && !error && (
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{hint}</div>
      )}
      {error && (
        <div className="entry-field-error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}

export default WorkerFormField;
