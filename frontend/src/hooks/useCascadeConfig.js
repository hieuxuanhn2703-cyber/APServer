import { useState, useEffect, useCallback } from 'react';
import { getCascadeConfig } from '../api/working';

/**
  * Hook to load and manage Product -> Colors cascade mapping
  * @returns {{
  *   cascade: Record<string, string[]>,
  *   products: Array<{ id: number, name: string, colors: Array<{ id: number, name: string, quantity: number }> }>,
  *   loading: boolean,
  *   error: string | null,
  *   refresh: () => Promise<void>
  * }}
  */
export function useCascadeConfig() {
  const [cascade, setCascade] = useState({});
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCascadeConfig();
      setCascade(data.cascade || {});
      setProducts(data.products || []);
    } catch (err) {
      console.error('Error fetching cascade config:', err);
      setError(err.message || 'Không thể tải danh mục sản phẩm.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  return {
    cascade,
    products,
    loading,
    error,
    refresh: fetchConfig,
  };
}

export default useCascadeConfig;
