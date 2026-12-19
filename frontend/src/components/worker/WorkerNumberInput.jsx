import React, { useState, useEffect, useRef } from 'react';

/**
 * Numeric Input for Worker Data Entry.
 * Replicates the legacy numeric_input.js behavior:
 * - On focus/tap: automatically clears '0' so the worker can type immediately.
 * - On blur: restores '0' if left empty.
 * - Enforces integer non-negative values.
 * 
 * @param {Object} props
 * @param {string} props.id - Input ID
 * @param {string} props.name - Field name
 * @param {number|string} props.value - Controlled input value
 * @param {Function} props.onChange - (name, value) => void
 * @param {number} [props.min=0] - Minimum allowed value
 * @param {number} [props.max] - Maximum allowed value
 * @param {boolean} [props.disabled=false]
 * @param {string} [props.placeholder="0"]
 */
export function WorkerNumberInput({
  id,
  name,
  value,
  onChange,
  min = 0,
  max,
  disabled = false,
  placeholder = '0',
  ...rest
}) {
  const inputRef = useRef(null);
  const [displayValue, setDisplayValue] = useState(
    value === 0 || value === '0' ? '0' : value === '' || value === null || value === undefined ? '0' : String(value)
  );
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      if (value === 0 || value === '0') {
        setDisplayValue('0');
      } else if (value === '' || value === null || value === undefined) {
        setDisplayValue('');
      } else {
        setDisplayValue(String(value));
      }
    }
  }, [value, isFocused]);

  // Mirror legacy numeric_input.js with native listeners:
  // - Focus: auto-clear '0'
  // - Blur: restore '0' if empty
  // - Touch: auto-clear '0'
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;

    const onFocus = () => {
      setIsFocused(true);
      if (el.value === '0') {
        el.value = '';
        setDisplayValue('');
      }
    };

    const onBlur = () => {
      setIsFocused(false);
      if (el.value === '' || isNaN(parseInt(el.value, 10))) {
        el.value = '0';
        setDisplayValue('0');
        if (typeof onChange === 'function') {
          onChange(name, 0);
        }
      } else {
        let parsed = Math.max(min, parseInt(el.value, 10));
        if (max !== undefined && max !== null) {
          parsed = Math.min(max, parsed);
        }
        el.value = String(parsed);
        setDisplayValue(String(parsed));
        if (typeof onChange === 'function') {
          onChange(name, parsed);
        }
      }
    };

    const onTouch = () => {
      if (el.value === '0') {
        el.value = '';
        setDisplayValue('');
      }
    };

    el.addEventListener('focus', onFocus);
    el.addEventListener('blur', onBlur);
    el.addEventListener('touchstart', onTouch);

    return () => {
      el.removeEventListener('focus', onFocus);
      el.removeEventListener('blur', onBlur);
      el.removeEventListener('touchstart', onTouch);
    };
  }, [name, onChange, min, max]);

  const handleChange = (e) => {
    const raw = e.target.value;
    if (raw === '') {
      setDisplayValue('');
      if (typeof onChange === 'function') {
        onChange(name, 0);
      }
      return;
    }

    // Allow only numeric digits
    const cleaned = raw.replace(/\D/g, '');
    if (cleaned === '') {
      setDisplayValue('');
      if (typeof onChange === 'function') {
        onChange(name, 0);
      }
      return;
    }

    const num = parseInt(cleaned, 10);
    const finalVal = max !== undefined ? Math.min(max, Math.max(min, num)) : Math.max(min, num);
    setDisplayValue(String(finalVal));
    if (typeof onChange === 'function') {
      onChange(name, finalVal);
    }
  };

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      id={id || `id_${name}`}
      name={name}
      value={displayValue}
      onChange={handleChange}
      disabled={disabled}
      placeholder={placeholder}
      className="numeric-input"
      autoComplete="off"
      {...rest}
    />
  );
}

export default WorkerNumberInput;
