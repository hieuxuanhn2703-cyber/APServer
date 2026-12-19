import React, { useState, useEffect, useRef } from 'react';
import { receiveDefectReturn, receiveSampleTake } from '../../api/working';
import WorkerNumberInput from './WorkerNumberInput';

const getTodayISO = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export function ReceiveExceptionModal({ ticket, onClose, onReceived }) {
  const [ngayNhan, setNgayNhan] = useState(getTodayISO());
  const [quantity, setQuantity] = useState(0);
  const [ghiChu, setGhiChu] = useState('');
  const [modalError, setModalError] = useState(null);
  const [isReceiving, setIsReceiving] = useState(false);
  const isReceivingRef = useRef(false);

  useEffect(() => {
    if (ticket && ticket.item) {
      setNgayNhan(getTodayISO());
      setQuantity(ticket.item.so_luong_treo ?? 0);
      setGhiChu('');
      setModalError(null);
      setIsReceiving(false);
      isReceivingRef.current = false;
    }
  }, [ticket]);

  useEffect(() => {
    if (!ticket) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isReceivingRef.current) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ticket, onClose]);

  if (!ticket || !ticket.item) {
    return null;
  }

  const { type, item } = ticket;
  const maxPending = Number(item.so_luong_treo || 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isReceivingRef.current || isReceiving) {
      return;
    }

    if (!ngayNhan) {
      setModalError('Vui lòng chọn ngày nhận lại.');
      return;
    }

    const qtyNum = parseInt(quantity, 10);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      setModalError('Số lượng nhận lại phải lớn hơn 0.');
      return;
    }
    if (qtyNum > maxPending) {
      setModalError(`Số lượng nhận lại vượt quá số lượng treo (${maxPending}).`);
      return;
    }

    isReceivingRef.current = true;
    setIsReceiving(true);
    setModalError(null);

    try {
      const payload = {
        ngay_nhan: ngayNhan,
        quantity: qtyNum,
        ghi_chu: ghiChu.trim(),
      };
      if (type === 'defect') {
        await receiveDefectReturn(item.id, payload);
      } else {
        await receiveSampleTake(item.id, payload);
      }
      if (typeof onReceived === 'function') {
        await onReceived();
      }
      onClose();
    } catch (err) {
      console.error('Receive back error:', err);
      const msg =
        err?.data?.error ||
        err?.data?.detail ||
        err?.message ||
        'Không thể ghi nhận lần nhận lại.';
      setModalError(msg);
    } finally {
      isReceivingRef.current = false;
      setIsReceiving(false);
    }
  };

  return (
    <div
      className="exc-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receiveModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isReceivingRef.current) {
          onClose();
        }
      }}
    >
      <div className="exc-modal-content">
        <button
          type="button"
          className="exc-modal-close"
          onClick={onClose}
          disabled={isReceiving}
          aria-label="Đóng hộp thoại"
        >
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
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <h3 id="receiveModalTitle" className="exc-modal-title">
          Ghi Nhận Lần Nhận Lại
        </h3>
        <div style={{ fontSize: '0.9rem', color: '#475569', marginBottom: '12px', fontWeight: 500 }}>
          {type === 'defect' ? 'Phiếu trả hàng lỗi' : 'Phiếu lấy hàng mẫu'}:{' '}
          <strong>
            {item.ma_hang} — {item.mau}
          </strong>
        </div>

        <div className="exc-modal-pending-info">
          <span>Số lượng đang còn thiếu:</span>
          <strong style={{ fontSize: '1.12rem', color: '#dc2626' }}>{maxPending}</strong>
        </div>

        {modalError && (
          <div className="entry-error-card" role="alert" style={{ marginBottom: '12px', padding: '10px 12px' }}>
            <div className="entry-error-header" style={{ fontSize: '0.88rem' }}>
              <span>{modalError}</span>
              <button
                type="button"
                className="entry-error-dismiss"
                onClick={() => setModalError(null)}
                aria-label="Đóng thông báo lỗi"
              >
                ×
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="entry-form-group" style={{ marginBottom: '12px' }}>
            <label htmlFor="modal_ngay_nhan" className="entry-label">
              Ngày nhận lại <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              type="date"
              id="modal_ngay_nhan"
              name="ngay_nhan"
              className="entry-input-date"
              value={ngayNhan}
              onChange={(e) => {
                setNgayNhan(e.target.value);
                if (modalError) setModalError(null);
              }}
              disabled={isReceiving}
            />
          </div>

          <div className="entry-form-group" style={{ marginBottom: '12px' }}>
            <label htmlFor="modal_quantity" className="entry-label">
              Số lượng thực tế nhận đợt này <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <WorkerNumberInput
              id="modal_quantity"
              name="quantity"
              value={quantity}
              onChange={(_, val) => {
                setQuantity(val);
                if (modalError) setModalError(null);
              }}
              disabled={isReceiving}
            />
          </div>

          <div className="entry-form-group" style={{ marginBottom: '12px' }}>
            <label htmlFor="modal_ghi_chu" className="entry-label">
              Ghi chú (tùy chọn)
            </label>
            <input
              type="text"
              id="modal_ghi_chu"
              name="ghi_chu"
              className="entry-input"
              value={ghiChu}
              onChange={(e) => setGhiChu(e.target.value)}
              placeholder="Ví dụ: Nhận đợt 1..."
              disabled={isReceiving}
            />
          </div>

          <div className="exc-modal-actions">
            <button
              type="submit"
              className="exc-btn-modal-confirm"
              disabled={isReceiving}
            >
              {isReceiving ? (
                <>
                  <span className="btn-spinner" aria-hidden="true"></span>
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                  <span>Lưu Lần Nhận Lại Này</span>
                </>
              )}
            </button>
            <button
              type="button"
              className="exc-btn-modal-cancel"
              onClick={onClose}
              disabled={isReceiving}
            >
              Hủy Bỏ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ReceiveExceptionModal;
