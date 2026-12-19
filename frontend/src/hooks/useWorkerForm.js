import { useState, useCallback, useRef } from 'react';

/**
 * Reusable Form State Hook for Worker Data Entry Forms
 * Supports:
 * - Controlled values & setters
 * - Field-level error extraction from DRF ApiError
 * - General/non-field error banners
 * - Submitting state with duplicate click prevention
 * - Success state & reset
 * 
 * @param {Object} options
 * @param {Object} options.initialValues - Default form field values
 * @param {Function} [options.validate] - Optional client validation: (values) => errors
 * @param {Function} [options.onSubmit] - Submission callback: (values) => Promise<any>
 * @param {Function} [options.onSuccess] - Callback when submission resolves successfully
 * @param {Function} [options.onError] - Callback when submission fails
 */
export function useWorkerForm({
  initialValues = {},
  validate = null,
  onSubmit = null,
  onSuccess = null,
  onError = null,
} = {}) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const isSubmittingRef = useRef(false);

  const setFieldValue = useCallback((name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      if (prev[name]) {
        const next = { ...prev };
        delete next[name];
        return next;
      }
      return prev;
    });
    setSubmitError(null);
    setIsSuccess(false);
  }, []);

  const handleChange = useCallback((eOrName, maybeValue) => {
    if (typeof eOrName === 'string') {
      setFieldValue(eOrName, maybeValue);
    } else if (eOrName && eOrName.target) {
      const { name, value, type, checked } = eOrName.target;
      setFieldValue(name, type === 'checkbox' ? checked : value);
    }
  }, [setFieldValue]);

  const handleNumberChange = useCallback((name, value) => {
    // Keep empty string or parse to integer
    if (value === '' || value === null || value === undefined) {
      setFieldValue(name, '');
      return;
    }
    const num = parseInt(value, 10);
    setFieldValue(name, isNaN(num) ? 0 : Math.max(0, num));
  }, [setFieldValue]);

  const setFieldError = useCallback((name, message) => {
    setErrors((prev) => ({ ...prev, [name]: message }));
  }, []);

  const clearErrors = useCallback(() => {
    setErrors({});
    setSubmitError(null);
  }, []);

  const resetForm = useCallback((nextValues = null) => {
    setValues(nextValues || initialValues);
    setErrors({});
    setSubmitError(null);
    isSubmittingRef.current = false;
    setIsSubmitting(false);
    setIsSuccess(false);
  }, [initialValues]);

  const handleSubmit = useCallback(async (e) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }

    // Prevent duplicate submissions synchronously before React re-renders disabled state
    if (isSubmittingRef.current || isSubmitting) {
      return;
    }

    // Client-side validation check
    if (typeof validate === 'function') {
      const validationErrors = validate(values);
      if (validationErrors && Object.keys(validationErrors).length > 0) {
        setErrors(validationErrors);
        const firstErrorKey = Object.keys(validationErrors)[0];
        setSubmitError(`Vui lòng kiểm tra lại: ${validationErrors[firstErrorKey]}`);
        return;
      }
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    setErrors({});

    try {
      if (typeof onSubmit !== 'function') {
        throw new Error('Chưa cấu hình hàm xử lý gửi dữ liệu (onSubmit).');
      }

      const result = await onSubmit(values);
      setIsSuccess(true);
      if (typeof onSuccess === 'function') {
        onSuccess(result, values);
      }
      return result;
    } catch (err) {
      console.error('Form submission error:', err);
      let generalMessage = err.message || 'Đã xảy ra lỗi khi gửi dữ liệu.';
      const fieldErrors = {};

      if (err.data && typeof err.data === 'object') {
        if (err.data.error) {
          generalMessage = err.data.error;
        } else if (err.data.detail) {
          generalMessage = err.data.detail;
        } else if (err.data.non_field_errors) {
          generalMessage = Array.isArray(err.data.non_field_errors)
            ? err.data.non_field_errors.join(', ')
            : err.data.non_field_errors;
        }

        // Map DRF field errors into fieldErrors object
        Object.entries(err.data).forEach(([key, val]) => {
          if (!['error', 'detail', 'non_field_errors'].includes(key)) {
            fieldErrors[key] = Array.isArray(val) ? val.join(', ') : String(val);
          }
        });
      }

      setErrors(fieldErrors);
      setSubmitError(generalMessage);

      if (typeof onError === 'function') {
        onError(err);
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [values, isSubmitting, validate, onSubmit, onSuccess, onError]);

  return {
    values,
    setValues,
    errors,
    submitError,
    isSubmitting,
    isSuccess,
    handleChange,
    handleNumberChange,
    setFieldValue,
    setFieldError,
    setSubmitError,
    clearErrors,
    resetForm,
    handleSubmit,
  };
}

export default useWorkerForm;
