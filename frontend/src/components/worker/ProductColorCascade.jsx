import React, { useEffect, useMemo } from 'react';
import useCascadeConfig from '../../hooks/useCascadeConfig';
import WorkerFormField from './WorkerFormField';

/**
 * Reusable Product -> Color Cascading Dropdown component.
 * Connects to GET /api/v1/working/config/cascade/
 * Automatically handles:
 * - Loading and error states
 * - Color options filtering based on selected product
 * - Clearing stale/invalid color selections when product changes (Edge Case B)
 * - Handling products with 0 colors gracefully (Edge Case A)
 * 
 * @param {Object} props
 * @param {string} props.selectedProduct - Current selected ma_hang
 * @param {string} props.selectedColor - Current selected mau
 * @param {Function} props.onChangeProduct - (productName) => void
 * @param {Function} props.onChangeColor - (colorName) => void
 * @param {string} [props.productError] - Error message for product
 * @param {string} [props.colorError] - Error message for color
 * @param {boolean} [props.disabled=false]
 * @param {boolean} [props.required=true]
 */
export function ProductColorCascade({
  selectedProduct = '',
  selectedColor = '',
  onChangeProduct,
  onChangeColor,
  productError = null,
  colorError = null,
  disabled = false,
  required = true,
}) {
  const { cascade, products, loading, error, refresh } = useCascadeConfig();

  // Extract sorted list of product names
  const productOptions = useMemo(() => {
    return Object.keys(cascade).sort((a, b) => a.localeCompare(b));
  }, [cascade]);

  // Extract available colors for the currently selected product
  const availableColors = useMemo(() => {
    if (!selectedProduct || !cascade[selectedProduct]) {
      return [];
    }
    return [...cascade[selectedProduct]].sort((a, b) => a.localeCompare(b));
  }, [cascade, selectedProduct]);

  // Edge Case B: If selectedColor is no longer valid for the selectedProduct, clear it
  // Wait until cascade config has finished loading without error so pre-populated edit values aren't wiped on initial mount
  useEffect(() => {
    if (loading || error || Object.keys(cascade).length === 0) {
      return;
    }
    if (selectedColor && selectedProduct) {
      const validColors = cascade[selectedProduct] || [];
      if (!validColors.includes(selectedColor)) {
        onChangeColor('');
      }
    } else if (!selectedProduct && selectedColor) {
      onChangeColor('');
    }
  }, [loading, error, selectedProduct, selectedColor, cascade, onChangeColor]);

  const handleProductChange = (e) => {
    const newProduct = e.target.value;
    onChangeProduct(newProduct);
    // Clear color if changing product
    const validColors = cascade[newProduct] || [];
    if (!validColors.includes(selectedColor)) {
      onChangeColor('');
    }
  };

  const handleColorChange = (e) => {
    onChangeColor(e.target.value);
  };

  if (error) {
    return (
      <div className="alert alert-danger" style={{ gridColumn: '1 / -1', margin: '8px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Lỗi tải danh mục mã hàng: {error}</span>
          <button
            type="button"
            className="btn btn-sm"
            style={{ fontSize: '0.8rem', padding: '2px 8px' }}
            onClick={refresh}
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Product Select Field */}
      <WorkerFormField
        label="Mã hàng"
        htmlFor="id_ma_hang"
        required={required}
        error={productError}
      >
        <select
          id="id_ma_hang"
          name="ma_hang"
          className="entry-select"
          value={selectedProduct}
          onChange={handleProductChange}
          disabled={disabled || loading}
        >
          <option value="">
            {loading ? '-- Đang nạp danh mục... --' : '-- Chọn mã hàng --'}
          </option>
          {productOptions.map((prod) => (
            <option key={prod} value={prod}>
              {prod}
            </option>
          ))}
        </select>
      </WorkerFormField>

      {/* Color Select Field */}
      <WorkerFormField
        label="Màu sắc"
        htmlFor="id_mau"
        required={required}
        error={colorError}
      >
        <select
          id="id_mau"
          name="mau"
          className="entry-select"
          value={selectedColor}
          onChange={handleColorChange}
          disabled={disabled || loading || !selectedProduct || availableColors.length === 0}
        >
          <option value="">
            {!selectedProduct
              ? '-- Chọn mã hàng trước --'
              : availableColors.length === 0
              ? '-- Không có màu --'
              : '-- Chọn màu sắc --'}
          </option>
          {availableColors.map((color) => (
            <option key={color} value={color}>
              {color}
            </option>
          ))}
        </select>
      </WorkerFormField>
    </>
  );
}

export default ProductColorCascade;
