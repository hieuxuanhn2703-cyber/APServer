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
import { createFinishingReport } from '../api/working';

const getTodayISO = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const createInitialValues = () => ({
  ngay_lam_viec: getTodayISO(),
  ma_hang: '',
  mau: '',
  size: 'N/A',
  the_bai: 0,
  gap_hang: 0,
  treo_dong_thung: 0,
});

export function FinishingFormPage() {
  const { user } = useAuth();
  const [successInfo, setSuccessInfo] = useState(null);

  const form = useWorkerForm({
    initialValues: createInitialValues(),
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
      const payload = {
        ...values,
        size: values.size || 'N/A',
      };
      return createFinishingReport(payload);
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
    form.resetForm(createInitialValues());
    setSuccessInfo(null);
  };

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', paddingBottom: '32px' }}>
      <div
        className="card fade-in"
        style={{
          marginBottom: '20px',
          borderLeft: '4px solid #9333ea',
          padding: '16px 20px',
          background: '#ffffff',
          borderRadius: '12px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
              Khu Vực Nhập Liệu Sản Xuất — Hoàn Thiện
            </h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px', margin: 0 }}>
              Báo cáo sản lượng các công đoạn hoàn thiện (Thẻ bài, Gấp hàng, Treo đóng thùng).
            </p>
          </div>
          <span
            style={{
              padding: '4px 10px',
              borderRadius: '6px',
              fontSize: '0.78rem',
              fontWeight: 700,
              background: '#f1f5f9',
              color: '#9333ea',
              border: '1px solid #e2e8f0',
            }}
          >
            Vai trò: {user?.role}
          </span>
        </div>
      </div>

      <WorkerFormShell
        title="Biểu Mẫu Báo Cáo Quy Trình Hoàn Thiện"
        subtitle="Báo cáo thẻ bài, gấp hàng, treo đóng thùng"
        icon={
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#eab308"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="16.5" y1="9.4" x2="7.5" y2="4.21"></line>
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
            <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
            <line x1="12" y1="22.08" x2="12" y2="12"></line>
          </svg>
        }
      >
        {form.isSuccess && (
          <FormSuccessCard
            message={`Đã lưu dữ liệu Hoàn thiện thành công cho mã hàng ${successInfo?.ma_hang} (${successInfo?.mau})!`}
            onContinue={handleReset}
            continueLabel="Nhập tiếp phiếu mới"
            secondaryLabel="Xem Danh Sách Đã Nhập"
            secondaryTo="/working/hoan-thien/danh-sach"
          />
        )}

        <FormErrorSummary
          error={form.submitError}
          fieldErrors={form.errors}
          onDismiss={form.clearErrors}
        />

        <form onSubmit={form.handleSubmit} noValidate>
          <div className="entry-section-header">1. Thông tin chung & Sản phẩm</div>
          <div className="entry-grid grid-cols-3">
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

          <div className="entry-section-header">2. Số lượng từng công đoạn hoàn thiện</div>
          <div className="entry-grid grid-cols-3">
            <WorkerFormField label="Thẻ Bài" htmlFor="id_the_bai" error={form.errors.the_bai}>
              <WorkerNumberInput
                id="id_the_bai"
                name="the_bai"
                value={form.values.the_bai}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField label="Gấp Hàng" htmlFor="id_gap_hang" error={form.errors.gap_hang}>
              <WorkerNumberInput
                id="id_gap_hang"
                name="gap_hang"
                value={form.values.gap_hang}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField
              label="Treo Đóng Thùng"
              htmlFor="id_treo_dong_thung"
              error={form.errors.treo_dong_thung}
            >
              <WorkerNumberInput
                id="id_treo_dong_thung"
                name="treo_dong_thung"
                value={form.values.treo_dong_thung}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>
          </div>

          <div className="entry-actions-row">
            <FormSubmitButton
              isSubmitting={form.isSubmitting}
              label="Lưu Dữ Liệu Hoàn Thiện"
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
            <Link to="/working/hoan-thien/danh-sach" className="btn-entry-list">
              Xem Danh Sách Đã Nhập
            </Link>
            <Link to="/working/ngoai-le" className="btn-entry-list">
              Trả Hàng / Lấy Mẫu
            </Link>
          </div>
        </form>
      </WorkerFormShell>
    </div>
  );
}

export default FinishingFormPage;
