import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import useWorkerForm from '../hooks/useWorkerForm';
import {
  WorkerFormShell,
  WorkerFormField,
  WorkerNumberInput,
  ProductColorCascade,
  FormErrorSummary,
  FormSubmitButton,
} from '../components/worker';
import { createReceipt } from '../api/inventory';
import './InventorySubPages.css';

const getTodayISO = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const createInitialValues = () => ({
  ngay_nhap: getTodayISO(),
  ma_hang: '',
  mau: '',
  ten_vat_tu: '',
  so_luong_kien: 0,
  don_vi: 'm',
  so_luong: '',
});

export function InventoryReceiptCreatePage() {
  const [successInfo, setSuccessInfo] = useState(null);

  const form = useWorkerForm({
    initialValues: createInitialValues(),
    validate: (values) => {
      const errs = {};
      if (!values.ngay_nhap) {
        errs.ngay_nhap = 'Vui lòng chọn ngày nhập.';
      }
      if (!values.ma_hang) {
        errs.ma_hang = 'Vui lòng chọn mã hàng.';
      }
      if (!values.mau) {
        errs.mau = 'Vui lòng chọn màu sắc.';
      }
      if (!values.ten_vat_tu || !values.ten_vat_tu.trim()) {
        errs.ten_vat_tu = 'Vui lòng nhập tên vật tư.';
      }
      const qty = parseFloat(values.so_luong);
      if (isNaN(qty) || qty <= 0) {
        errs.so_luong = 'Số lượng phải lớn hơn 0.';
      } else if (values.don_vi === 'chiếc' && !Number.isInteger(qty)) {
        errs.so_luong = "Khi đơn vị là 'chiếc', số lượng phải là số nguyên dương.";
      }
      return errs;
    },
    onSubmit: async (values) =>
      createReceipt({
        ngay_nhap: values.ngay_nhap,
        ma_hang: values.ma_hang,
        mau: values.mau,
        ten_vat_tu: values.ten_vat_tu.trim(),
        so_luong_kien: Number(values.so_luong_kien || 0),
        don_vi: values.don_vi || 'm',
        so_luong: parseFloat(values.so_luong),
      }),
    onSuccess: (res, values) => {
      setSuccessInfo({
        id: res?.id,
        ma_hang: values.ma_hang,
        mau: values.mau,
        ten_vat_tu: values.ten_vat_tu.trim(),
        so_luong: values.so_luong,
        don_vi: values.don_vi,
      });
    },
  });

  const handleReset = () => {
    form.resetForm(createInitialValues());
    setSuccessInfo(null);
  };

  return (
    <div className="inv-sub-container" style={{ maxWidth: '900px' }}>
      <WorkerFormShell
        title="Biểu Mẫu Ghi Nhận Nhập Kho"
        subtitle="Nhập kho nguyên liệu, vật tư mới vào hệ thống"
        icon={
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#10b981"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
        }
      >
        {form.isSuccess && (
          <div className="entry-success-card" role="status">
            <div className="entry-success-header">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                <polyline points="22 4 12 14.01 9 11.01"></polyline>
              </svg>
              <span>
                Đã lưu phiếu nhập kho #{successInfo?.id}: {successInfo?.ten_vat_tu} ({successInfo?.ma_hang} — {successInfo?.mau}, {successInfo?.so_luong} {successInfo?.don_vi})!
              </span>
            </div>
            <div className="entry-success-buttons">
              <button
                type="button"
                className="btn-success-view-list"
                onClick={handleReset}
              >
                Nhập tiếp phiếu mới
              </button>
              <Link to="/inventory/lich-su-nhap" className="btn-entry-list" style={{ minHeight: '40px' }}>
                Xem Lịch Sử Nhập Kho
              </Link>
              <Link to="/inventory" className="btn-entry-list" style={{ minHeight: '40px' }}>
                Về Tổng Hợp Kho
              </Link>
            </div>
          </div>
        )}

        <FormErrorSummary
          error={form.submitError}
          fieldErrors={form.errors}
          onDismiss={form.clearErrors}
        />

        <form onSubmit={form.handleSubmit} noValidate>
          <div className="entry-section-header">1. Ngày nhập</div>
          <div className="entry-grid grid-cols-1" style={{ maxWidth: '300px' }}>
            <WorkerFormField
              label="Ngày nhập"
              htmlFor="id_ngay_nhap"
              required
              error={form.errors.ngay_nhap}
            >
              <input
                type="date"
                id="id_ngay_nhap"
                name="ngay_nhap"
                className="entry-input-date"
                value={form.values.ngay_nhap}
                onChange={form.handleChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>
          </div>

          <div className="entry-section-header">2. Mã hàng, Màu sắc & Vật tư</div>
          <div className="entry-grid grid-cols-3">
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

            <WorkerFormField
              label="Tên vật tư"
              htmlFor="id_ten_vat_tu"
              required
              error={form.errors.ten_vat_tu}
            >
              <input
                type="text"
                id="id_ten_vat_tu"
                name="ten_vat_tu"
                className="entry-input"
                placeholder="Nhập tên vật tư..."
                value={form.values.ten_vat_tu}
                onChange={form.handleChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>
          </div>

          <div className="entry-section-header">3. Số lượng & Đơn vị tính</div>
          <div className="entry-grid grid-cols-3">
            <WorkerFormField
              label="Số lượng kiện/cây"
              htmlFor="id_so_luong_kien"
              error={form.errors.so_luong_kien}
            >
              <WorkerNumberInput
                id="id_so_luong_kien"
                name="so_luong_kien"
                value={form.values.so_luong_kien}
                onChange={form.handleNumberChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>

            <WorkerFormField
              label="Đơn vị"
              htmlFor="id_don_vi"
              required
              error={form.errors.don_vi}
            >
              <select
                id="id_don_vi"
                name="don_vi"
                className="entry-select"
                value={form.values.don_vi}
                onChange={form.handleChange}
                disabled={form.isSubmitting}
              >
                <option value="m">m</option>
                <option value="y">y</option>
                <option value="chiếc">chiếc</option>
              </select>
            </WorkerFormField>

            <WorkerFormField
              label="Số lượng"
              htmlFor="id_so_luong"
              required
              error={form.errors.so_luong}
            >
              <input
                type="number"
                id="id_so_luong"
                name="so_luong"
                className="entry-input"
                min="0"
                step={form.values.don_vi === 'chiếc' ? '1' : '0.01'}
                placeholder={form.values.don_vi === 'chiếc' ? 'Nhập số nguyên' : 'Nhập số lượng'}
                value={form.values.so_luong}
                onChange={form.handleChange}
                disabled={form.isSubmitting}
              />
            </WorkerFormField>
          </div>

          <div className="entry-actions-row">
            <FormSubmitButton
              isSubmitting={form.isSubmitting}
              label="Lưu Phiếu Nhập"
              submittingLabel="Đang lưu phiếu..."
            />
            <button
              type="button"
              className="btn-entry-list"
              onClick={handleReset}
              disabled={form.isSubmitting}
            >
              Làm mới biểu mẫu
            </button>
          </div>
        </form>
      </WorkerFormShell>
    </div>
  );
}

export default InventoryReceiptCreatePage;
