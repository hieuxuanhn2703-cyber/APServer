import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  WorkerFormShell,
  WorkerNumberInput,
  FormErrorSummary,
  FormSuccessCard,
} from '../components/worker';
import {
  getCascadeConfig,
  createProduct,
  deleteProduct,
  createProductColor,
  updateProductColor,
  deleteProductColor,
} from '../api/working';
import './AdminPages.css';

export function ConfigManagementPage() {
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Add Product modal
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [initialColors, setInitialColors] = useState([]);
  const [addProdError, setAddProdError] = useState(null);
  const [isSavingProd, setIsSavingProd] = useState(false);
  const isSavingProdRef = useRef(false);

  // Add/Edit Color modal
  const [colorModal, setColorModal] = useState(null); // { mode: 'add' | 'edit', productId, productName, colorId?, name, quantity }
  const [colorError, setColorError] = useState(null);
  const [isSavingColor, setIsSavingColor] = useState(false);
  const isSavingColorRef = useRef(false);

  // Delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'product' | 'color', id, label }
  const [isDeleting, setIsDeleting] = useState(false);
  const isDeletingRef = useRef(false);

  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getCascadeConfig();
      setProducts(Array.isArray(res?.products) ? res.products : []);
    } catch (err) {
      setError(err?.message || 'Không thể tải danh mục mã hàng.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => (p.name || '').toLowerCase().includes(q));
  }, [products, searchTerm]);

  const openAddProductModal = () => {
    setShowAddProduct(true);
    setNewProdName('');
    setInitialColors([]);
    setAddProdError(null);
    setIsSavingProd(false);
    isSavingProdRef.current = false;
  };

  const handleAddInitialColorRow = () => {
    setInitialColors((prev) => [...prev, { name: '', quantity: 0 }]);
  };

  const handleRemoveInitialColorRow = (idx) => {
    setInitialColors((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveNewProduct = async (e) => {
    e.preventDefault();
    if (isSavingProdRef.current || isSavingProd) return;

    const trimmedName = newProdName.trim();
    if (!trimmedName) {
      setAddProdError('Vui lòng nhập tên mã hàng.');
      return;
    }

    const validColors = [];
    for (const row of initialColors) {
      const cName = (row.name || '').trim();
      if (!cName) continue;
      const qty = parseInt(row.quantity, 10);
      if (isNaN(qty) || qty < 0) {
        setAddProdError(`Số lượng của màu '${cName}' không hợp lệ.`);
        return;
      }
      validColors.push({ name: cName, quantity: qty });
    }

    isSavingProdRef.current = true;
    setIsSavingProd(true);
    setAddProdError(null);
    setSuccessMsg(null);

    let createdProduct = null;
    try {
      createdProduct = await createProduct({ name: trimmedName });
      for (const c of validColors) {
        await createProductColor({
          product: createdProduct.id,
          name: c.name,
          quantity: c.quantity,
        });
      }
      setShowAddProduct(false);
      setSuccessMsg(
        `Đã thêm mã hàng ${trimmedName}${validColors.length > 0 ? ` kèm ${validColors.length} màu` : ''}.`
      );
      await fetchProducts();
    } catch (err) {
      if (createdProduct) {
        await fetchProducts();
      }
      const msg =
        err?.data?.name?.[0] ||
        err?.data?.non_field_errors?.[0] ||
        err?.data?.error ||
        err?.message ||
        'Không thể tạo mã hàng mới.';
      setAddProdError(msg);
    } finally {
      isSavingProdRef.current = false;
      setIsSavingProd(false);
    }
  };

  const openAddColorModal = (product) => {
    setColorModal({
      mode: 'add',
      productId: product.id,
      productName: product.name,
      name: '',
      quantity: 0,
    });
    setColorError(null);
    setIsSavingColor(false);
    isSavingColorRef.current = false;
  };

  const openEditColorModal = (product, color) => {
    setColorModal({
      mode: 'edit',
      productId: product.id,
      productName: product.name,
      colorId: color.id,
      name: color.name,
      quantity: color.quantity ?? 0,
    });
    setColorError(null);
    setIsSavingColor(false);
    isSavingColorRef.current = false;
  };

  const handleSaveColor = async (e) => {
    e.preventDefault();
    if (!colorModal || isSavingColorRef.current || isSavingColor) return;

    const trimmedName = (colorModal.name || '').trim();
    if (!trimmedName) {
      setColorError('Vui lòng nhập tên màu.');
      return;
    }
    const qty = parseInt(colorModal.quantity, 10);
    if (isNaN(qty) || qty < 0) {
      setColorError('Số lượng phải lớn hơn hoặc bằng 0.');
      return;
    }

    isSavingColorRef.current = true;
    setIsSavingColor(true);
    setColorError(null);
    setSuccessMsg(null);

    try {
      if (colorModal.mode === 'add') {
        await createProductColor({
          product: colorModal.productId,
          name: trimmedName,
          quantity: qty,
        });
        setSuccessMsg(`Đã thêm màu "${trimmedName}" cho mã hàng ${colorModal.productName}.`);
      } else {
        await updateProductColor(colorModal.colorId, {
          name: trimmedName,
          quantity: qty,
        });
        setSuccessMsg(`Đã cập nhật màu "${trimmedName}" cho mã hàng ${colorModal.productName}.`);
      }
      setColorModal(null);
      await fetchProducts();
    } catch (err) {
      const msg =
        err?.data?.non_field_errors?.[0] ||
        err?.data?.name?.[0] ||
        err?.data?.error ||
        err?.message ||
        'Không thể lưu màu sắc.';
      setColorError(msg);
    } finally {
      isSavingColorRef.current = false;
      setIsSavingColor(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeletingRef.current || isDeleting) return;
    isDeletingRef.current = true;
    setIsDeleting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      if (deleteTarget.type === 'product') {
        await deleteProduct(deleteTarget.id);
        setSuccessMsg(`Đã xóa mã hàng ${deleteTarget.label}.`);
      } else {
        await deleteProductColor(deleteTarget.id);
        setSuccessMsg(`Đã xóa màu ${deleteTarget.label}.`);
      }
      setDeleteTarget(null);
      await fetchProducts();
    } catch (err) {
      setError(err?.data?.error || err?.message || 'Không thể xóa mục đã chọn.');
      setDeleteTarget(null);
    } finally {
      isDeletingRef.current = false;
      setIsDeleting(false);
    }
  };

  return (
    <div className="adm-container">
      <WorkerFormShell
        title="Quản Lý Cấu Hình Mã Hàng & Màu Sắc"
        subtitle="Thiết lập danh mục mã hàng, màu sắc và tổng số lượng đơn hàng"
        icon={
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#7c3aed"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
            <line x1="7" y1="7" x2="7.01" y2="7"></line>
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

        <FormErrorSummary error={error} fieldErrors={{}} onDismiss={() => setError(null)} />

        <div className="adm-toolbar">
          <input
            type="text"
            className="adm-search-input"
            placeholder="Tìm theo mã hàng..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <button type="button" className="adm-btn-primary" onClick={openAddProductModal}>
            + Thêm Mã Hàng Mới
          </button>
        </div>

        {isLoading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
            Đang tải danh mục mã hàng...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '10px' }}>
            Chưa có mã hàng nào phù hợp.
          </div>
        ) : (
          filteredProducts.map((p) => (
            <div key={p.id} className="adm-product-card">
              <div className="adm-product-header">
                <div className="adm-product-title-wrap">
                  <h3 className="adm-product-title">{p.name}</h3>
                  <span className="adm-badge-count">{(p.colors || []).length} màu</span>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="adm-btn-primary"
                    style={{ height: '36px', fontSize: '0.84rem' }}
                    onClick={() => openAddColorModal(p)}
                  >
                    + Thêm Màu
                  </button>
                  <button
                    type="button"
                    className="adm-btn-sm danger"
                    style={{ height: '36px' }}
                    onClick={() =>
                      setDeleteTarget({
                        type: 'product',
                        id: p.id,
                        label: p.name,
                      })
                    }
                  >
                    Xóa Mã Hàng
                  </button>
                </div>
              </div>

              <div className="adm-color-list">
                {!p.colors || p.colors.length === 0 ? (
                  <div style={{ fontSize: '0.86rem', color: '#94a3b8' }}>
                    Chưa có màu sắc nào cho mã hàng này.
                  </div>
                ) : (
                  p.colors.map((c) => (
                    <div key={c.id} className="adm-color-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <strong style={{ color: '#1e293b' }}>{c.name}</strong>
                        <span className="adm-color-qty-badge">
                          Tổng số lượng: {Number(c.quantity || 0).toLocaleString('en-US')}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="adm-btn-sm warning"
                          onClick={() => openEditColorModal(p, c)}
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          className="adm-btn-sm danger"
                          onClick={() =>
                            setDeleteTarget({
                              type: 'color',
                              id: c.id,
                              label: `${p.name} - ${c.name}`,
                            })
                          }
                        >
                          Xóa
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))
        )}
      </WorkerFormShell>

      {/* Add Product Modal */}
      {showAddProduct && (
        <div
          className="adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSavingProdRef.current) setShowAddProduct(false);
          }}
        >
          <div className="adm-modal-card">
            <h3 style={{ margin: '0 0 12px 0', fontSize: '1.1rem', color: '#0f172a' }}>
              Thêm Mã Hàng Mới
            </h3>
            {addProdError && (
              <div className="entry-error-card" role="alert" style={{ marginBottom: '12px', padding: '10px 12px' }}>
                <span>{addProdError}</span>
              </div>
            )}
            <form onSubmit={handleSaveNewProduct} noValidate>
              <div className="entry-form-group" style={{ marginBottom: '14px' }}>
                <label htmlFor="new_product_name" className="entry-label">
                  Tên mã hàng <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  id="new_product_name"
                  className="entry-input"
                  placeholder="Ví dụ: AT3"
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  disabled={isSavingProd}
                />
              </div>

              <div style={{ marginBottom: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span className="entry-label" style={{ margin: 0 }}>
                    Màu sắc ban đầu (tùy chọn)
                  </span>
                  <button
                    type="button"
                    className="adm-btn-sm"
                    onClick={handleAddInitialColorRow}
                    disabled={isSavingProd}
                  >
                    + Thêm dòng màu
                  </button>
                </div>
                {initialColors.map((row, idx) => (
                  <div
                    key={idx}
                    style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}
                  >
                    <input
                      type="text"
                      className="entry-input"
                      placeholder="Tên màu..."
                      value={row.name}
                      onChange={(e) =>
                        setInitialColors((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                        )
                      }
                      disabled={isSavingProd}
                    />
                    <input
                      type="number"
                      min="0"
                      className="entry-input"
                      style={{ width: '110px' }}
                      placeholder="SL"
                      value={row.quantity}
                      onChange={(e) =>
                        setInitialColors((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, quantity: e.target.value } : item))
                        )
                      }
                      disabled={isSavingProd}
                    />
                    <button
                      type="button"
                      className="adm-btn-sm danger"
                      onClick={() => handleRemoveInitialColorRow(idx)}
                      disabled={isSavingProd}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="adm-btn-sm"
                  onClick={() => setShowAddProduct(false)}
                  disabled={isSavingProd}
                >
                  Hủy
                </button>
                <button type="submit" className="adm-btn-primary" disabled={isSavingProd}>
                  {isSavingProd ? 'Đang lưu...' : 'Lưu Mã Hàng'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Color Modal */}
      {colorModal && (
        <div
          className="adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSavingColorRef.current) setColorModal(null);
          }}
        >
          <div className="adm-modal-card">
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.1rem', color: '#0f172a' }}>
              {colorModal.mode === 'add' ? 'Thêm Màu Mới' : 'Chỉnh Sửa Màu'} — {colorModal.productName}
            </h3>
            {colorError && (
              <div className="entry-error-card" role="alert" style={{ marginBottom: '12px', padding: '10px 12px' }}>
                <span>{colorError}</span>
              </div>
            )}
            <form onSubmit={handleSaveColor} noValidate>
              <div className="entry-form-group" style={{ marginBottom: '12px' }}>
                <label htmlFor="modal_color_name" className="entry-label">
                  Tên màu <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  id="modal_color_name"
                  className="entry-input"
                  value={colorModal.name}
                  onChange={(e) => setColorModal((p) => ({ ...p, name: e.target.value }))}
                  disabled={isSavingColor}
                />
              </div>

              <div className="entry-form-group" style={{ marginBottom: '14px' }}>
                <label htmlFor="modal_color_qty" className="entry-label">
                  Tổng số lượng đơn hàng
                </label>
                <WorkerNumberInput
                  id="modal_color_qty"
                  name="quantity"
                  value={colorModal.quantity}
                  onChange={(_, val) => setColorModal((p) => ({ ...p, quantity: val }))}
                  disabled={isSavingColor}
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="adm-btn-sm"
                  onClick={() => setColorModal(null)}
                  disabled={isSavingColor}
                >
                  Hủy
                </button>
                <button type="submit" className="adm-btn-primary" disabled={isSavingColor}>
                  {isSavingColor ? 'Đang lưu...' : 'Lưu Màu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeletingRef.current) setDeleteTarget(null);
          }}
        >
          <div className="adm-modal-card">
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.08rem', color: '#0f172a' }}>
              Xác nhận xóa
            </h3>
            <p style={{ fontSize: '0.9rem', color: '#475569', marginBottom: '16px' }}>
              Bạn có chắc chắn muốn xóa{' '}
              <strong>
                {deleteTarget.type === 'product' ? `mã hàng ${deleteTarget.label}` : `màu ${deleteTarget.label}`}
              </strong>
              ?
            </p>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="adm-btn-sm"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                Hủy
              </button>
              <button
                type="button"
                className="adm-btn-sm danger"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ConfigManagementPage;
