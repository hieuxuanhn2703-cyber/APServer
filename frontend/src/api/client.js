/**
 * Centralized API Client
 * Wraps native fetch with JWT authorization header injection,
 * automatic token refreshing upon 401, JSON serialization, and normalized error handling.
 */

import tokenStorage from '../utils/tokenStorage';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

// Custom API Error class for rich error inspection
export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// Track ongoing refresh promise to prevent race conditions during parallel 401s
let refreshTokenPromise = null;

async function refreshAccessToken() {
  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) {
    tokenStorage.clearTokens();
    window.dispatchEvent(new CustomEvent('auth:session-expired'));
    throw new ApiError('No refresh token available', 401);
  }

  try {
    const response = await fetch(`${BASE_URL}/auth/token/refresh/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({ refresh: refreshToken }),
    });

    if (!response.ok) {
      throw new ApiError('Refresh token expired or invalid', response.status);
    }

    const data = await response.json();
    if (data.access) {
      tokenStorage.setAccessToken(data.access);
      return data.access;
    }

    throw new ApiError('Invalid refresh response', 401);
  } catch (err) {
    tokenStorage.clearTokens();
    window.dispatchEvent(new CustomEvent('auth:session-expired'));
    throw err;
  } finally {
    refreshTokenPromise = null;
  }
}

async function _authenticatedFetch(endpoint, options = {}) {
  const {
    method = 'GET',
    headers = {},
    body = null,
    skipAuth = false,
    ...restOptions
  } = options;

  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${BASE_URL}${normalizedEndpoint}`;

  const requestHeaders = {
    'Accept': 'application/json',
    ...headers,
  };

  if (body && !(body instanceof FormData) && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (!skipAuth) {
    let token = tokenStorage.getAccessToken();
    if (!token && tokenStorage.hasRefreshToken() && !endpoint.includes('/auth/token/')) {
      try {
        if (!refreshTokenPromise) {
          refreshTokenPromise = refreshAccessToken();
        }
        token = await refreshTokenPromise;
      } catch {
        throw new ApiError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', 401);
      }
    }
    if (token) {
      requestHeaders['Authorization'] = `Bearer ${token}`;
    }
  }

  const fetchOptions = {
    method,
    headers: requestHeaders,
    body: body && !(body instanceof FormData) && typeof body === 'object' ? JSON.stringify(body) : body,
    ...restOptions,
  };

  let response;
  try {
    response = await fetch(url, fetchOptions);
  } catch (networkError) {
    throw new ApiError('Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng.', 0, networkError);
  }

  if (response.status === 401 && !skipAuth && !endpoint.includes('/auth/token/')) {
    try {
      if (!refreshTokenPromise) {
        refreshTokenPromise = refreshAccessToken();
      }
      const newAccessToken = await refreshTokenPromise;

      requestHeaders['Authorization'] = `Bearer ${newAccessToken}`;
      response = await fetch(url, {
        ...fetchOptions,
        headers: requestHeaders,
      });
    } catch {
      throw new ApiError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', 401);
    }
  }

  return response;
}

async function _parseErrorResponse(response) {
  const contentType = response.headers.get('content-type');
  let data = null;
  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  let errorMessage = `Yêu cầu thất bại (${response.status})`;
  if (typeof data === 'object' && data !== null) {
    if (data.error) {
      errorMessage = data.error;
    } else if (data.detail) {
      errorMessage = data.detail;
    } else if (data.message) {
      errorMessage = data.message;
    } else if (data.non_field_errors) {
      errorMessage = Array.isArray(data.non_field_errors) ? data.non_field_errors.join(', ') : data.non_field_errors;
    } else {
      const fieldErrors = Object.entries(data)
        .map(([key, val]) => `${key}: ${Array.isArray(val) ? val.join(', ') : val}`)
        .join('; ');
      if (fieldErrors) {
        errorMessage = fieldErrors;
      }
    }
  }
  return new ApiError(errorMessage, response.status, data);
}

export async function apiClient(endpoint, options = {}) {
  const response = await _authenticatedFetch(endpoint, options);
  if (!response.ok) {
    throw await _parseErrorResponse(response);
  }
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    return response.json();
  }
  return response.text();
}

export async function downloadBlob(endpoint, fallbackFilename = 'export.xlsx') {
  const response = await _authenticatedFetch(endpoint, {
    method: 'GET',
    headers: {
      Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json',
    },
  });

  if (!response.ok) {
    throw await _parseErrorResponse(response);
  }

  let filename = fallbackFilename;
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)"?/i);
  if (match && match[1]) {
    try {
      filename = decodeURIComponent(match[1].trim());
    } catch {
      filename = match[1].trim();
    }
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export async function fetchAllPages(initialEndpoint) {
  const allResults = [];
  let nextEndpoint = initialEndpoint;
  let guard = 0;

  while (nextEndpoint && guard < 100) {
    guard += 1;
    const res = await apiClient(nextEndpoint);
    if (Array.isArray(res)) {
      return res;
    }
    if (Array.isArray(res?.results)) {
      allResults.push(...res.results);
    }
    if (res?.next) {
      const parsed = new URL(res.next, window.location.origin);
      nextEndpoint = parsed.pathname.replace(/^\/api\/v1/, '') + parsed.search;
    } else {
      nextEndpoint = null;
    }
  }

  return allResults;
}

export function buildQueryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      if (Array.isArray(value)) {
        value.forEach((v) => {
          if (v !== undefined && v !== null && String(v).trim() !== '') {
            query.append(key, v);
          }
        });
      } else {
        query.append(key, value);
      }
    }
  });
  const str = query.toString();
  return str ? `?${str}` : '';
}

export default apiClient;
