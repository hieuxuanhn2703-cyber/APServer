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
import { createProcessReport } from '../api/working';

const getTodayISO = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export function ProcessFormPage() {
  const { user } = useAuth();
  const [successInfo, setSuccessInfo] = useState(null);

  const form = useWorkerForm({
    initialValues: {
      ngay_lam_viec: getTodayISO(),
      xuong: 0,
      to: 0,
      so_luong_ld: 0,
      ma_hang: '',
      mau: '',
      size: 'N/A',
      nhan_btp: 0,
      vao_chuyen: 0,
      giua_chuyen: 0,
      ra_chuyen: 0,
      thu_hoa: 0,
      la_thanh_pham: 0,
      nhap_hoan_thien: 0,
    },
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
      return createProcessReport(payload);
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
    form.resetForm({
      ngay_lam_viec: getTodayISO(),
      xuong: 0,
      to: 0,
      so_luong_ld: 0,
      ma_hang: '',
      mau: '',
      size: 'N/A',
      nhan_btp: 0,
      vao_chuyen: 0,
      giua_chuyen: 0,
      ra_chuyen: 0,
      thu_hoa: 0,
      la_thanh_pham: 0,
      nhap_hoan_thien: 0,
    });
    setSuccessInfo(null);
  };

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', paddingBottom: '32px' }}>
      <div
        className="card fade-in"
        style={{
          marginBottom: '20px',
          borderLeft: '4px solid #16a34a',
          padding: '16px 20px',
          background: '#ffffff',
          borderRadius: '12px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
              Khu Vực Nhập Liệu Sản Xuất — Chuyền May
            </h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px', margin: 0 }}>
              Nhập sản lượng thực tế từng công đoạn chuyền may (Nhận BTP đến Nhập hoàn thiện).
            </p>
          </div>
          <span
            style={{
              padding: '4px 10px',
              borderRadius: '6px',
              fontSize: '0.78rem',
              fontWeight: 700,
              background: '#f1f5f9',
              color: '#16a34a',
              border: '1px solid #e2e8f0',
            }}
          >
            Vai trò: {user?.role}
          </span>
        </div>
      </div>

      <WorkerFormShell
        title="Biểu Mẫu Báo Cáo Sản Xuất"
        subtitle="Nhập sản lượng thực tế từng công đoạn"
        icon={
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
            <line x1="8" y1="21" x2="16" y2="21"></line>
            <line x1="12" y1="17" x2="12" y2="21"></line>
          </svg>
        }
      >
        {form.isSuccess && (
          <FormSuccessCard
            message={`Đã lưu dữ liệu Sản xuất thành công cho mã hàng ${successInfo?.ma_hang} (${successInfo?.mau}) — Xưởng ${successInfo?.xuong}, Tổ ${successInfo?.to}!`}
            onContinue={handleReset}
            continueLabel="Nhập tiếp phiếu mới"
            secondaryLabel="Xem Danh Sách Đã Nhập"
            secondaryTo="/working/san-xuat/danh-sach"
          />
        )}

        <FormErrorSummary
          error={form.submitError}
          fieldErrors={form.errors}
          onDismiss={form.clearErrors}
        />

        <form onSubmit={form.handleSubmit} noValidate>
          <div className="entry-section-header">1. Thông tin ca làm việc</div>
          <div className="entry-grid grid-cols-4">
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

            <WorkerFormField
              label="Số Lượng Lao Động"
              htmlFor="id_so_luong_ld"
              error={form.errors.so_luong_ld}
            >
              <WorkerNumberInput
                id="id_so_luong_ld"
                name="so_luong_ld"
                value={form.values.so_luong_ld}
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

          <div className="entry-section-header">3. Sản lượng các công đoạn</div>
          <div className="entry-grid grid-cols-4">
            <WorkerFormField label="Nhận BTP" htmlFor="id_nhan_btp" error={form.errors.nhan_btp}>
              <WorkerNumberInput
                id="id_nhan_btp"
                name="nhan_btp"
                value={form.values.nhan_btp}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField label="Vào Chuyền" htmlFor="id_vao_chuyen" error={form.errors.vao_chuyen}>
              <WorkerNumberInput
                id="id_vao_chuyen"
                name="vao_chuyen"
                value={form.values.vao_chuyen}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField label="Giữa Chuyền" htmlFor="id_giua_chuyen" error={form.errors.giua_chuyen}>
              <WorkerNumberInput
                id="id_giua_chuyen"
                name="giua_chuyen"
                value={form.values.giua_chuyen}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField label="Ra Chuyền" htmlFor="id_ra_chuyen" error={form.errors.ra_chuyen}>
              <WorkerNumberInput
                id="id_ra_chuyen"
                name="ra_chuyen"
                value={form.values.ra_chuyen}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField label="Thu Hoá" htmlFor="id_thu_hoa" error={form.errors.thu_hoa}>
              <WorkerNumberInput
                id="id_thu_hoa"
                name="thu_hoa"
                value={form.values.thu_hoa}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField label="Là Thành Phẩm" htmlFor="id_la_thanh_pham" error={form.errors.la_thanh_pham}>
              <WorkerNumberInput
                id="id_la_thanh_pham"
                name="la_thanh_pham"
                value={form.values.la_thanh_pham}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <div className="entry-form-group" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="id_nhap_hoan_thien" className="entry-label">
                Nhập Hoàn Thiện
              </label>
              <WorkerNumberInput
                id="id_nhap_hoan_thien"
                name="nhap_hoan_thien"
                value={form.values.nhap_hoan_thien}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
              {form.errors.nhap_hoan_thien && (
                <div className="entry-field-error">{form.errors.nhap_hoan_thien}</div>
              )}
            </div>
          </div>

          <div className="entry-actions-row">
            <FormSubmitButton
              isSubmitting={form.isSubmitting}
              label="Lưu Dữ Liệu"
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
            <Link to="/working/san-xuat/danh-sach" className="btn-entry-list">
              Xem Danh Sách Đã Nhập
            </Link>
          </div>
        </form>
      </WorkerFormShell>
    </div>
  );
}

export default ProcessFormPage;
