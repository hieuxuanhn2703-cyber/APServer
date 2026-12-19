import React, { useState, useRef } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import authApi from '../api/auth';

const REGISTER_ROLES = [
  { value: 'BASIC', label: 'Sản xuất (BASIC)' },
  { value: 'NHA_CAT', label: 'Nhà cắt (NHA_CAT)' },
  { value: 'KCS', label: 'Kiểm tra chất lượng (KCS)' },
  { value: 'HOAN_THIEN', label: 'Hoàn thiện (HOAN_THIEN)' },
  { value: 'KHO', label: 'Kho vật tư (KHO)' },
  { value: 'KE_TOAN', label: 'Kế toán (KE_TOAN)' },
  { value: 'QUAN_LY', label: 'Quản lý (QUAN_LY)' },
];

export function RegisterPage() {
  const { isAuthenticated } = useAuth();
  const [name, setName] = useState('');
  const [account, setAccount] = useState('');
  const [role, setRole] = useState('BASIC');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;

    setFormError('');
    setSuccessMessage('');

    const trimmedName = name.trim();
    const trimmedAccount = account.trim();

    if (!trimmedName) {
      setFormError('Vui lòng nhập họ và tên.');
      return;
    }
    if (!trimmedAccount) {
      setFormError('Vui lòng nhập tên tài khoản.');
      return;
    }
    if (!password) {
      setFormError('Vui lòng nhập mật khẩu.');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Mật khẩu nhập lại không khớp.');
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const res = await authApi.register({
        name: trimmedName,
        account: trimmedAccount,
        password,
        confirm_password: confirmPassword,
        role,
      });
      setSuccessMessage(
        res?.message || 'Đăng ký thành công! Vui lòng chờ quản trị viên phê duyệt tài khoản.'
      );
      setName('');
      setAccount('');
      setPassword('');
      setConfirmPassword('');
      setRole('BASIC');
    } catch (err) {
      setFormError(err?.data?.error || err?.message || 'Đăng ký thất bại. Vui lòng thử lại.');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-page-container">
      <div className="login-card">
        <div className="login-header">
          <div style={{ fontSize: '2.5rem', marginBottom: '8px' }} aria-hidden="true">📝</div>
          <h1 className="login-title">ĐĂNG KÝ TÀI KHOẢN</h1>
          <p className="login-subtitle">Hệ Thống Quản Lý Sản Xuất - May An Phát</p>
        </div>

        {formError && (
          <div
            id="register-error-msg"
            className="alert alert-danger"
            role="alert"
            aria-live="polite"
          >
            {formError}
          </div>
        )}

        {successMessage && (
          <div
            id="register-success-msg"
            className="alert alert-success"
            role="status"
            aria-live="polite"
          >
            <div>{successMessage}</div>
            <div style={{ marginTop: '8px' }}>
              <Link
                to="/login"
                style={{ color: '#065f46', fontWeight: 700, textDecoration: 'underline' }}
              >
                Quay lại trang Đăng nhập
              </Link>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="reg_name">Họ và tên</label>
            <input
              id="reg_name"
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Ví dụ: Nguyễn Văn A"
              disabled={isSubmitting}
              autoFocus
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg_account">Tên tài khoản</label>
            <input
              id="reg_account"
              type="text"
              className="form-input"
              value={account}
              onChange={(e) => {
                setAccount(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Nhập tên đăng nhập..."
              autoComplete="username"
              disabled={isSubmitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg_role">Bộ phận / Vai trò</label>
            <select
              id="reg_role"
              className="form-input"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              disabled={isSubmitting}
            >
              {REGISTER_ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="reg_password">Mật khẩu</label>
            <input
              id="reg_password"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Nhập mật khẩu..."
              autoComplete="new-password"
              disabled={isSubmitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg_confirm_password">Xác nhận mật khẩu</label>
            <input
              id="reg_confirm_password"
              type="password"
              className="form-input"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Nhập lại mật khẩu..."
              autoComplete="new-password"
              disabled={isSubmitting}
            />
          </div>

          <button
            type="submit"
            className="btn-submit-login"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? 'Đang gửi đăng ký...' : 'Đăng Ký Tài Khoản'}
          </button>
        </form>

        <div style={{ marginTop: '18px', textAlign: 'center', fontSize: '0.9rem', color: '#64748b' }}>
          Đã có tài khoản?{' '}
          <Link to="/login" style={{ color: '#2563eb', fontWeight: 600, textDecoration: 'none' }}>
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    </div>
  );
}

export default RegisterPage;
