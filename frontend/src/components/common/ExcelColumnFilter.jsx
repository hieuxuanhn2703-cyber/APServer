import React, { useState, useEffect, useRef, useMemo } from 'react';
import ReactDOM from 'react-dom';
import './ExcelColumnFilter.css';

/**
 * Reusable Excel-Style Multi-Select Column Header Filter.
 * Renders trigger button inline inside <th> and fixed-position popup via Portal
 * so sticky headers / horizontal scroll containers never clip the dropdown.
 */
export function ExcelColumnFilter({
  title,
  options = [],
  selected = [],
  onApply,
  onClear,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [checkedSet, setCheckedSet] = useState(() => new Set());
  const [coords, setCoords] = useState({ top: 0, left: 0 });

  const btnRef = useRef(null);
  const popupRef = useRef(null);
  const searchInputRef = useRef(null);
  const checkAllRef = useRef(null);

  const isFiltered = Array.isArray(selected) && selected.length > 0;

  const visibleOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => String(opt).toLowerCase().includes(q));
  }, [options, search]);

  const computePosition = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const popupWidth = 236;
    const estHeight = 310;

    let left = rect.left;
    if (left + popupWidth > window.innerWidth - 10) {
      left = window.innerWidth - popupWidth - 10;
    }
    if (left < 10) left = 10;

    let top = rect.bottom + 4;
    if (rect.bottom + estHeight > window.innerHeight - 10 && rect.top - estHeight > 10) {
      top = rect.top - estHeight - 4;
    }
    setCoords({ top, left });
  };

  const handleToggleOpen = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    setSearch('');
    const initial = isFiltered ? new Set(selected) : new Set(options);
    setCheckedSet(initial);
    computePosition();
    setIsOpen(true);
  };

  // Focus search box on open
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      if (searchInputRef.current) {
        searchInputRef.current.focus();
      }
    }, 30);
    return () => clearTimeout(timer);
  }, [isOpen]);

  // Sync (Select All) checkbox & indeterminate state
  useEffect(() => {
    if (!isOpen || !checkAllRef.current) return;
    if (visibleOptions.length === 0) {
      checkAllRef.current.checked = false;
      checkAllRef.current.indeterminate = false;
      return;
    }
    const checkedVisible = visibleOptions.filter((opt) => checkedSet.has(opt)).length;
    if (checkedVisible === visibleOptions.length) {
      checkAllRef.current.checked = true;
      checkAllRef.current.indeterminate = false;
    } else if (checkedVisible === 0) {
      checkAllRef.current.checked = false;
      checkAllRef.current.indeterminate = false;
    } else {
      checkAllRef.current.checked = false;
      checkAllRef.current.indeterminate = true;
    }
  }, [isOpen, visibleOptions, checkedSet]);

  // Close on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleMouseDown = (e) => {
      if (popupRef.current && popupRef.current.contains(e.target)) return;
      if (btnRef.current && btnRef.current.contains(e.target)) return;
      setIsOpen(false);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleToggleAll = (e) => {
    const isChecked = e.target.checked;
    setCheckedSet((prev) => {
      const next = new Set(prev);
      visibleOptions.forEach((opt) => {
        if (isChecked) {
          next.add(opt);
        } else {
          next.delete(opt);
        }
      });
      return next;
    });
  };

  const handleToggleOption = (val) => {
    setCheckedSet((prev) => {
      const next = new Set(prev);
      if (next.has(val)) {
        next.delete(val);
      } else {
        next.add(val);
      }
      return next;
    });
  };

  const handleApply = () => {
    const selectedVals = options.filter((opt) => checkedSet.has(opt));
    setIsOpen(false);
    if (selectedVals.length === 0 || selectedVals.length >= options.length) {
      if (onClear) onClear();
    } else if (onApply) {
      onApply(selectedVals);
    }
  };

  const handleClear = () => {
    setIsOpen(false);
    if (onClear) onClear();
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`excel-filter-btn ${isFiltered ? 'is-filtered' : ''}`}
        onClick={handleToggleOpen}
        title={isFiltered ? `Đang lọc ${title}: ${selected.join(', ')}` : `Lọc ${title}`}
        aria-label={`Lọc ${title}`}
        aria-expanded={isOpen}
      >
        {isFiltered ? (
          <svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor" aria-hidden="true">
            <path d="M10 18h4v-2h-4v2zM3 6v2h18V6H3zm3 7h12v-2H6v2z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor" aria-hidden="true">
            <path d="M7 10l5 5 5-5z" />
          </svg>
        )}
      </button>

      {isOpen &&
        ReactDOM.createPortal(
          <div
            ref={popupRef}
            className="excel-filter-popup"
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label={`Lọc ${title}`}
          >
            <div className="ef-header">
              <span className="ef-title">Lọc: {title}</span>
              <button
                type="button"
                className="ef-close-btn"
                onClick={() => setIsOpen(false)}
                title="Đóng"
                aria-label="Đóng"
              >
                &times;
              </button>
            </div>

            <div className="ef-search-box">
              <input
                ref={searchInputRef}
                type="text"
                className="ef-search-input"
                placeholder="Tìm kiếm giá trị..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoComplete="off"
              />
            </div>

            <div className="ef-options-container">
              {visibleOptions.length > 0 && (
                <label className="ef-option-item ef-select-all">
                  <input ref={checkAllRef} type="checkbox" onChange={handleToggleAll} />
                  <span>(Chọn tất cả)</span>
                </label>
              )}

              <div className="ef-list">
                {visibleOptions.length === 0 ? (
                  <div className="ef-empty-msg">(Không có dữ liệu)</div>
                ) : (
                  visibleOptions.map((val) => (
                    <label key={val} className="ef-option-item">
                      <input
                        type="checkbox"
                        checked={checkedSet.has(val)}
                        onChange={() => handleToggleOption(val)}
                      />
                      <span>{val}</span>
                    </label>
                  ))
                )}
              </div>
            </div>

            <div className="ef-footer">
              <button type="button" className="ef-btn ef-btn-clear" onClick={handleClear}>
                Xóa lọc
              </button>
              <button type="button" className="ef-btn ef-btn-apply" onClick={handleApply}>
                Áp dụng
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export default ExcelColumnFilter;
