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
import { createKcsReport } from '../api/working';

const getTodayISO = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const createInitialValues = () => ({
  ngay_lam_viec: getTodayISO(),
  xuong: 0,
  to: 0,
  ma_hang: '',
  mau: '',
  size: 'N/A',
  qua_tay: 0,
  dat: 0,
  loi: 0,
  tong_dat: 0,
});

export function KcsFormPage() {
  const { user } = useAuth();
  const [successInfo, setSuccessInfo] = useState(null);

  const form = useWorkerForm({
    initialValues: createInitialValues(),
    validate: (values) => {
      const errs = {};
      if (!values.ngay_lam_viec) {
        errs.ngay_lam_viec = 'Vui lòng chọn ngày làm việc.';
      }
      if (!values.xuong || Number(values.xuong) < 1) {
        errs.xuong = 'Vui lòng nhập số xưởng khác 0.';
      }
      if (!values.to || Number(values.to) < 1) {
        errs.to = 'Vui lòng nhập số tổ khác 0.';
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
      return createKcsReport(payload);
    },
    onSuccess: (res, values) => {
      setSuccessInfo({
        id: res?.id,
        ma_hang: values.ma_hang,
        mau: values.mau,
        xuong: values.xuong,
        to: values.to,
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
          borderLeft: '4px solid #ea580c',
          padding: '16px 20px',
          background: '#ffffff',
          borderRadius: '12px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
              Khu Vực Nhập Liệu Sản Xuất — KCS
            </h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px', margin: 0 }}>
              Báo cáo kiểm tra chất lượng sản phẩm (Qua tay, Đạt, Lỗi, Tổng đạt).
            </p>
          </div>
          <span
            style={{
              padding: '4px 10px',
              borderRadius: '6px',
              fontSize: '0.78rem',
              fontWeight: 700,
              background: '#f1f5f9',
              color: '#ea580c',
              border: '1px solid #e2e8f0',
            }}
          >
            Vai trò: {user?.role}
          </span>
        </div>
      </div>

      <WorkerFormShell
        title="Biểu Mẫu Báo Cáo Quy Trình KCS"
        subtitle="Báo cáo kiểm tra chất lượng sản phẩm"
        icon={
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#ea580c"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            <polyline points="9 12 11 14 15 10"></polyline>
          </svg>
        }
      >
        {form.isSuccess && (
          <FormSuccessCard
            message={`Đã lưu dữ liệu KCS thành công cho mã hàng ${successInfo?.ma_hang} (${successInfo?.mau}) — Xưởng ${successInfo?.xuong}, Tổ ${successInfo?.to}!`}
            onContinue={handleReset}
            continueLabel="Nhập tiếp phiếu mới"
            secondaryLabel="Xem Danh Sách Đã Nhập"
            secondaryTo="/working/kcs/danh-sach"
          />
        )}

        <FormErrorSummary
          error={form.submitError}
          fieldErrors={form.errors}
          onDismiss={form.clearErrors}
        />

        <form onSubmit={form.handleSubmit} noValidate>
          <div className="entry-section-header">1. Thông tin ca làm việc & Đơn vị</div>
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

            <WorkerFormField
              label="Xưởng"
              htmlFor="id_xuong"
              required
              error={form.errors.xuong}
            >
              <WorkerNumberInput
                id="id_xuong"
                name="xuong"
                value={form.values.xuong}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField
              label="Tổ"
              htmlFor="id_to"
              required
              error={form.errors.to}
            >
              <WorkerNumberInput
                id="id_to"
                name="to"
                value={form.values.to}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>
          </div>

          <div className="entry-section-header">2. Mã hàng & Màu sắc</div>
          <div className="entry-grid grid-cols-2">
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

          <div className="entry-section-header">3. Số lượng kiểm tra chất lượng</div>
          <div className="entry-grid grid-cols-4">
            <WorkerFormField label="Qua Tay" htmlFor="id_qua_tay" error={form.errors.qua_tay}>
              <WorkerNumberInput
                id="id_qua_tay"
                name="qua_tay"
                value={form.values.qua_tay}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField label="Đạt" htmlFor="id_dat" error={form.errors.dat}>
              <WorkerNumberInput
                id="id_dat"
                name="dat"
                value={form.values.dat}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField label="Lỗi" htmlFor="id_loi" error={form.errors.loi}>
              <WorkerNumberInput
                id="id_loi"
                name="loi"
                value={form.values.loi}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField label="Tổng Đạt" htmlFor="id_tong_dat" error={form.errors.tong_dat}>
              <WorkerNumberInput
                id="id_tong_dat"
                name="tong_dat"
                value={form.values.tong_dat}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>
          </div>

          <div className="entry-actions-row">
            <FormSubmitButton
              isSubmitting={form.isSubmitting}
              label="Lưu Dữ Liệu KCS"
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
            <Link to="/working/kcs/danh-sach" className="btn-entry-list">
              Xem Danh Sách Đã Nhập
            </Link>
          </div>
        </form>
      </WorkerFormShell>
    </div>
  );
}

export default KcsFormPage;
