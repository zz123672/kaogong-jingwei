import { useCallback, useEffect, useRef, useState } from 'react';

const BASE = '/api';

async function request(path, { method = 'GET', body, headers } = {}) {
  const res = await fetch(BASE + path, {
    method,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(headers || {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!res.ok) {
    const err = new Error(data?.error || `请求失败（${res.status}）`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  get: (p, opt) => request(p, opt),
  post: (p, body, opt) => request(p, { ...opt, method: 'POST', body }),
  put: (p, body) => request(p, { method: 'PUT', body }),
  patch: (p, body, opt) => request(p, { ...opt, method: 'PATCH', body }),
  del: (p) => request(p, { method: 'DELETE' }),
};

/** 极简数据请求 hook：loading / error / data / refetch */
export function useFetch(path, { skip = false } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(!skip);
  const [error, setError] = useState(null);
  const last = useRef(path);

  const load = useCallback(async () => {
    if (!path) return;
    last.current = path;
    setLoading(true);
    setError(null);
    try {
      const d = await api.get(path);
      if (last.current === path) setData(d);
    } catch (e) {
      if (last.current === path) setError(e);
    } finally {
      if (last.current === path) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    if (skip) return;
    load();
  }, [load, skip]);

  return { data, loading, error, refetch: load, setData };
}

/** 构建查询串，自动忽略空值 */
export function qs(obj) {
  const p = new URLSearchParams();
  Object.entries(obj || {}).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    p.set(k, String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : '';
}
