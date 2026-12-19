import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import useWorkerForm from '../hooks/useWorkerForm';
import {
  WorkerFormShell,
  WorkerFormField,
  WorkerNumberInput,
  ProductColorCascade,
  FormErrorSummary,
  FormSubmitButton,
  FormSuccessCard,
} from '../components/worker';
import { createCutReport } from '../api/working';
import { getLocalTodayISO } from '../utils/date';

export function CutFormPage() {
  const { user } = useAuth();
  const [successInfo, setSuccessInfo] = useState(null);

  const form = useWorkerForm({
    initialValues: {
      ngay_lam_viec: getLocalTodayISO(),
      ma_hang: '',
      mau: '',
      size: 'M',
      cat_chinh: 0,
      cat_lot: 0,
      cat_mex: 0,
      cat_bong: 0,
    },
    validate: (values) => {
      const errs = {};
      if (!values.ngay_lam_viec) {
        errs.ngay_lam_viec = 'Vui lòng chọn ngày làm việc.';
      }
      if (!values.ma_hang) {
        errs.ma_hang = 'Vui lòng chọn mã hàng.';
      }
      if (!values.mau) {
        errs.mau = 'Vui lòng chọn màu sắc.';
      }
      return errs;
    },
    onSubmit: async (values) => {
      // In Phase 4D-2A foundation, we test submit using the hardened Cut API
      // (or mock test payload if role is different)
      const res = await createCutReport(values);
      return res;
    },
    onSuccess: (res, values) => {
      setSuccessInfo({
        id: res?.id,
        ma_hang: values.ma_hang,
        mau: values.mau,
      });
    },
  });

  const handleReset = () => {
    form.resetForm();
    setSuccessInfo(null);
  };

  const getRoleGuidance = () => {
    switch (user?.role) {
      case 'NHA_CAT':
        return {
          dept: 'Tổ Cắt',
          desc: 'Tài khoản của bạn được cấp quyền nhập sản lượng Cắt (Cắt chính, lót, mex, bông).',
          color: '#0284c7',
        };
      case 'BASIC':
        return {
          dept: 'Sản Xuất (Chuyền may)',
          desc: 'Tài khoản của bạn được cấp quyền nhập dữ liệu 7 công đoạn chuyền may.',
          color: '#16a34a',
        };
      case 'KCS':
        return {
          dept: 'Bộ Phận KCS',
          desc: 'Tài khoản của bạn được cấp quyền ghi nhận kiểm tra chất lượng (Qua tay, đạt, lỗi, tổng đạt).',
          color: '#d97706',
        };
      case 'HOAN_THIEN':
        return {
          dept: 'Bộ Phận Hoàn Thiện',
          desc: 'Tài khoản của bạn được cấp quyền nhập thành phẩm hoàn thiện và tạo phiếu ngoại lệ (trả hàng, lấy mẫu).',
          color: '#9333ea',
        };
      case 'QUAN_LY':
      case 'PREMIUM':
        return {
          dept: 'Quản Trị / Quản Lý',
          desc: 'Bạn có toàn quyền truy cập, đối soát và nhập liệu thay mặt các tổ sản xuất.',
          color: '#2563eb',
        };
      default:
        return {
          dept: 'Sản Xuất',
          desc: 'Khung nền tảng nhập liệu quy trình sản xuất đã sẵn sàng.',
          color: '#475569',
        };
    }
  };

  const roleInfo = getRoleGuidance();

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', paddingBottom: '32px' }}>
      {/* Role Guidance Card */}
      <div
        className="card fade-in"
        style={{
          marginBottom: '20px',
          borderLeft: `4px solid ${roleInfo.color}`,
          padding: '16px 20px',
          background: '#ffffff',
          borderRadius: '12px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
              Khu Vực Nhập Liệu Sản Xuất — {roleInfo.dept}
            </h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px', margin: 0 }}>
              {roleInfo.desc}
            </p>
          </div>
          <span
            style={{
              padding: '4px 10px',
              borderRadius: '6px',
              fontSize: '0.78rem',
              fontWeight: 700,
              background: '#f1f5f9',
              color: roleInfo.color,
              border: '1px solid #e2e8f0',
            }}
          >
            Vai trò: {user?.role}
          </span>
        </div>
      </div>

      {/* Main Worker Form Shell */}
      <WorkerFormShell
        title="Biểu Mẫu Báo Cáo Tổ Cắt"
        subtitle="Hệ thống nhập dữ liệu sản lượng Tổ Cắt"
        icon={
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
            <line x1="16" y1="13" x2="8" y2="13"></line>
            <line x1="16" y1="17" x2="8" y2="17"></line>
            <polyline points="10 9 9 9 8 9"></polyline>
          </svg>
        }
      >
        {/* Success Banner */}
        {form.isSuccess && (
          <FormSuccessCard
            message={`Đã ghi nhận dữ liệu thành công cho mã hàng ${successInfo?.ma_hang} (${successInfo?.mau})!`}
            onContinue={handleReset}
            continueLabel="Nhập tiếp phiếu mới"
            secondaryLabel="Xem Danh Sách Đã Nhập"
            secondaryTo="/working/to-cat/danh-sach"
          />
        )}

        {/* General Error Banner */}
        <FormErrorSummary
          error={form.submitError}
          fieldErrors={form.errors}
          onDismiss={form.clearErrors}
        />

        <form onSubmit={form.handleSubmit} noValidate>
          {/* Section 1: Thông tin chung & Sản phẩm */}
          <div className="entry-section-header">
            1. Thông tin ca làm việc & Mã hàng
          </div>

          <div className="entry-grid grid-cols-3">
            {/* Work Date */}
            <WorkerFormField
              label="Ngày làm việc"
              htmlFor="id_ngay_lam_viec"
              required
              error={form.errors.ngay_lam_viec}
            >
              <input
                type="date"
                id="id_ngay_lam_viec"
                name="ngay_lam_viec"
                className="entry-input-date"
                value={form.values.ngay_lam_viec}
                onChange={form.handleChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            {/* Product -> Color Cascade */}
            <ProductColorCascade
              selectedProduct={form.values.ma_hang}
              selectedColor={form.values.mau}
              onChangeProduct={(val) => form.setFieldValue('ma_hang', val)}
              onChangeColor={(val) => form.setFieldValue('mau', val)}
              productError={form.errors.ma_hang}
              colorError={form.errors.mau}
              disabled={form.isSubmitting}
              required
            />
          </div>

          {/* Section 2: Sản lượng mẫu */}
          <div className="entry-section-header">
            2. Số lượng sản lượng ghi nhận
          </div>

          <div className="entry-grid grid-cols-4">
            <WorkerFormField label="Sản lượng chính" htmlFor="id_cat_chinh" error={form.errors.cat_chinh}>
              <WorkerNumberInput
                id="id_cat_chinh"
                name="cat_chinh"
                value={form.values.cat_chinh}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField label="Sản lượng lót" htmlFor="id_cat_lot" error={form.errors.cat_lot}>
              <WorkerNumberInput
                id="id_cat_lot"
                name="cat_lot"
                value={form.values.cat_lot}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField label="Sản lượng mex" htmlFor="id_cat_mex" error={form.errors.cat_mex}>
              <WorkerNumberInput
                id="id_cat_mex"
                name="cat_mex"
                value={form.values.cat_mex}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField label="Sản lượng bông" htmlFor="id_cat_bong" error={form.errors.cat_bong}>
              <WorkerNumberInput
                id="id_cat_bong"
                name="cat_bong"
                value={form.values.cat_bong}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>
          </div>

          {/* Actions */}
          <div className="entry-actions-row">
            <FormSubmitButton
              isSubmitting={form.isSubmitting}
              label="Lưu Dữ Liệu Sản Xuất"
              submittingLabel="Đang gửi dữ liệu..."
            />
            <button
              type="button"
              className="btn-entry-list"
              onClick={handleReset}
              disabled={form.isSubmitting}
            >
              Làm mới biểu mẫu
            </button>
            <Link to="/working/to-cat/danh-sach" className="btn-entry-list">
              Xem Danh Sách Đã Nhập
            </Link>
          </div>
        </form>
      </WorkerFormShell>
    </div>
  );
}

export default CutFormPage;
