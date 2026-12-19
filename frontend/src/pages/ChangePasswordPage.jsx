import React, { useState, useRef } from 'react';
import { useAuth } from '../hooks/useAuth';
import authApi from '../api/auth';
import {
  WorkerFormShell,
  WorkerFormField,
  FormErrorSummary,
  FormSubmitButton,
  FormSuccessCard,
} from '../components/worker';

export function ChangePasswordPage() {
  const { user } = useAuth();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  const clearFeedback = () => {
    setFieldErrors({});
    setSubmitError(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) {
      return;
    }

    const errs = {};
    if (!oldPassword) {
      errs.old_password = 'Vui lòng nhập mật khẩu cũ.';
    }
    if (!newPassword) {
      errs.new_password = 'Vui lòng nhập mật khẩu mới.';
    }
    if (newPassword && newPassword !== confirmPassword) {
      errs.confirm_password = 'Mật khẩu mới không khớp.';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      const firstKey = Object.keys(errs)[0];
      setSubmitError(errs[firstKey]);
      setSuccessMsg(null);
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setFieldErrors({});
    setSubmitError(null);
    setSuccessMsg(null);

    try {
      const res = await authApi.changePassword({
        old_password: oldPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setSuccessMsg(res?.message || 'Đổi mật khẩu thành công.');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      const msg =
        err?.data?.error ||
        err?.data?.detail ||
        err?.message ||
        'Không thể đổi mật khẩu. Vui lòng thử lại.';
      setSubmitError(msg);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: '560px', margin: '0 auto', paddingBottom: '32px' }}>
      <WorkerFormShell
        title="Đổi Mật Khẩu"
        subtitle={`Cập nhật mật khẩu tài khoản ${user?.account || ''}`}
        icon={
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#2563eb"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          </svg>
        }
      >
        {successMsg && (
          <FormSuccessCard
            message={successMsg}
            onContinue={() => setSuccessMsg(null)}
            continueLabel="Đóng thông báo"
          />
        )}

        <FormErrorSummary
          error={submitError}
          fieldErrors={fieldErrors}
          onDismiss={() => {
            setFieldErrors({});
            setSubmitError(null);
          }}
        />

        <form onSubmit={handleSubmit} noValidate>
          <div className="entry-grid grid-cols-1">
            <WorkerFormField
              label="Mật khẩu cũ"
              htmlFor="id_old_password"
              required
              error={fieldErrors.old_password}
            >
              <input
                type="password"
                id="id_old_password"
                name="old_password"
                className="entry-input"
                autoComplete="current-password"
                value={oldPassword}
                onChange={(e) => {
                  clearFeedback();
                  setOldPassword(e.target.value);
                }}
                disabled={isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField
              label="Mật khẩu mới"
              htmlFor="id_new_password"
              required
              error={fieldErrors.new_password}
            >
              <input
                type="password"
                id="id_new_password"
                name="new_password"
                className="entry-input"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  clearFeedback();
                  setNewPassword(e.target.value);
                }}
                disabled={isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField
              label="Nhập lại mật khẩu mới"
              htmlFor="id_confirm_password"
              required
              error={fieldErrors.confirm_password}
            >
              <input
                type="password"
                id="id_confirm_password"
                name="confirm_password"
                className="entry-input"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  clearFeedback();
                  setConfirmPassword(e.target.value);
                }}
                disabled={isSubmitting}
              />
            </WorkerFormField>
          </div>

          <div className="entry-actions-row">
            <FormSubmitButton
              isSubmitting={isSubmitting}
              label="Xác nhận"
              submittingLabel="Đang cập nhật..."
            />
          </div>
        </form>
      </WorkerFormShell>
    </div>
  );
}

export default ChangePasswordPage;
