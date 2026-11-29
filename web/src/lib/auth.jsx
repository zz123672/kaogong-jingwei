import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const AuthCtx = createContext(null);

/**
 * 全站身份：服务端以 cookie(token) 认人，这里只保留当前用户快照。
 * 未登录时 user.registered = false —— 匿名身份依然可用，只是数据不跨设备。
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const d = await api.get('/auth/me');
      setUser(d.user);
      return d.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email, password) => {
    const d = await api.post('/auth/login', { email, password });
    setUser(d.user);
    return d;
  }, []);

  const register = useCallback(async (payload) => {
    const d = await api.post('/auth/register', payload);
    setUser(d.user);
    return d;
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout');
    // 退出后服务端会再发一个匿名身份，刷新拿到新的 user
    await refresh();
  }, [refresh]);

  /** 申请重置邮件（邮箱不存在也返回成功，避免探测） */
  const forgotPassword = useCallback(async (email) => api.post('/auth/forgot', { email }), []);

  /** 校验重置链接是否还有效 */
  const checkResetToken = useCallback(async (token) => api.get(`/auth/reset/check?token=${encodeURIComponent(token)}`), []);

  /** 提交新密码，成功后服务端直接下发会话，无需再登录一次 */
  const resetPassword = useCallback(async (token, password) => {
    const d = await api.post('/auth/reset', { token, password });
    setUser(d.user);
    return d;
  }, []);

  return (
    <AuthCtx.Provider
      value={{
        user,
        ready,
        isAuthed: Boolean(user?.registered),
        refresh,
        login,
        register,
        logout,
        forgotPassword,
        checkResetToken,
        resetPassword,
      }}
    >
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用');
  return ctx;
}

/** 展示名：昵称 → 邮箱前缀 → 匿名 */
export function displayName(user) {
  if (!user) return '匿名同学';
  if (user.nickname) return user.nickname;
  if (user.email) return user.email.split('@')[0];
  return '匿名同学';
}
