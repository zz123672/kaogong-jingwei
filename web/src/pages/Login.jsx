import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, displayName } from '../lib/auth.jsx';
import { Input, Field, Button } from '../components/ui.jsx';
import { IconCheck } from '../components/Icons.jsx';

const TABS = [
  { key: 'login', label: '登录' },
  { key: 'register', label: '注册' },
];

function Notice({ tone = 'error', children }) {
  const map = {
    error: 'border-red-200 bg-red-50 text-red-700',
    ok: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  };
  return (
    <div className={`rounded-md border px-3 py-2 text-[12.5px] leading-6 ${map[tone]}`}>
      {children}
    </div>
  );
}

/** 输入框右侧的小按钮（显示密码 / 清空等），不参与 tab 顺序 */
function InlineToggle({ onClick, children, pressed }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-1.5 py-0.5 text-[11.5px] text-slate-400 hover:bg-slate-100 hover:text-navy"
    >
      {children}
    </button>
  );
}

export default function Login() {
  const { user, isAuthed, login, register, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const from = loc.state?.from || '/';

  const [tab, setTab] = useState(loc.state?.tab === 'register' ? 'register' : 'login');
  const [form, setForm] = useState({
    email: '',
    password: '',
    confirm: '',
    nickname: '',
  });
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  const set = (k) => (e) => {
    setErr(null);
    setForm((f) => ({ ...f, [k]: e.target.value }));
  };

  const switchTab = (k) => {
    setTab(k);
    setErr(null);
    setDone(null);
    setForm((f) => ({ ...f, password: '', confirm: '' }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    setErr(null);

    const email = form.email.trim();
    if (!email.includes('@')) return setErr('请填写正确的邮箱地址');

    if (tab === 'register') {
      if (form.password.length < 8) return setErr('密码至少 8 位');
      if (form.password !== form.confirm) return setErr('两次输入的密码不一致');
    } else if (!form.password) {
      return setErr('请填写密码');
    }

    setBusy(true);
    try {
      if (tab === 'register') {
        await register({
          email,
          password: form.password,
          nickname: form.nickname.trim() || undefined,
        });
        setDone('注册成功，已自动登录');
      } else {
        const d = await login(email, form.password);
        setDone('登录成功');
        if (d?.orphanedGuestRecords > 0) {
          setErr(
            `已登录，但登录前以游客身份产生的 ${d.orphanedGuestRecords} 条记录不会被合并到该账号。`
          );
        }
      }
      // 留一点时间让用户看到成功状态，再跳回来源页
      setTimeout(() => nav(from, { replace: true }), 650);
    } catch (e2) {
      setErr(e2.message || '操作失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  }

  /* 已登录：不显示表单，直接给出可去的地方 */
  if (isAuthed && !done) {
    return (
      <div className="mx-auto max-w-[440px] py-10 sm:py-16">
        <div className="rounded-lg border border-line bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2 text-[13px] text-emerald-600">
            <IconCheck size={15} />
            已登录
          </div>
          <h1 className="mt-2 text-[20px] font-semibold text-navy">{displayName(user)}</h1>
          <p className="mt-1 text-[12.5px] text-slate-500">{user?.email}</p>

          <div className="mt-6 space-y-2 text-[13px]">
            <Link
              to="/match"
              className="flex h-10 items-center justify-center rounded-md bg-navy text-white hover:bg-navy-dark"
            >
              去职位匹配
            </Link>
            <Link
              to="/favorites"
              className="flex h-10 items-center justify-center rounded-md border border-line text-slate-700 hover:border-navy/40 hover:text-navy"
            >
              我的收藏
            </Link>
            <button
              type="button"
              onClick={async () => {
                setBusy(true);
                try {
                  await logout();
                  setTab('login');
                  setDone(null);
                } finally {
                  setBusy(false);
                }
              }}
              disabled={busy}
              className="flex h-10 w-full items-center justify-center rounded-md text-[13px] text-slate-500 hover:text-navy disabled:opacity-60"
            >
              {busy ? '退出中…' : '退出登录'}
            </button>
          </div>
        </div>
        <p className="mt-4 text-center text-[12px] text-slate-400">
          <Link to="/" className="hover:text-navy">返回首页</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[440px] py-8 sm:py-14">
      <div className="text-center">
        <h1 className="text-[22px] font-semibold tracking-tight text-navy sm:text-[24px]">
          {tab === 'login' ? '登录公考经纬' : '创建账号'}
        </h1>
        <p className="mt-2 text-[12.5px] leading-6 text-slate-500">
          登录后，收藏、待办、提问记录跟着账号走，换设备也能看到
        </p>
      </div>

      <div className="mt-6 rounded-lg border border-line bg-white p-5 sm:p-6">
        {/* 登录 / 注册 切换：下划线式，未选中与选中对比明确 */}
        <div className="mb-5 flex border-b border-line">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => switchTab(t.key)}
              aria-selected={tab === t.key}
              className={`-mb-px flex-1 border-b-2 pb-2.5 pt-1 text-[13.5px] transition-colors ${
                tab === t.key
                  ? 'border-navy font-medium text-navy'
                  : 'border-transparent text-slate-500 hover:text-navy'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5" noValidate>
          <Field label="邮箱">
            <Input
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={set('email')}
              required
            />
          </Field>

          {tab === 'register' && (
            <Field label="昵称" hint="选填，论坛发帖时显示；不填就用邮箱前缀">
              <Input
                type="text"
                name="nickname"
                maxLength={20}
                placeholder="例如：备考的小林"
                value={form.nickname}
                onChange={set('nickname')}
              />
            </Field>
          )}

          <Field label="密码" hint={tab === 'register' ? '至少 8 位，建议字母加数字' : undefined}>
            <div className="relative">
              <Input
                type={showPw ? 'text' : 'password'}
                name="password"
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                placeholder={tab === 'register' ? '设置密码' : '输入密码'}
                value={form.password}
                onChange={set('password')}
                className="pr-14"
                required
              />
              <InlineToggle onClick={() => setShowPw((v) => !v)} pressed={showPw}>
                {showPw ? '隐藏' : '显示'}
              </InlineToggle>
            </div>
          </Field>

          {tab === 'register' && (
            <Field label="确认密码">
              <Input
                type={showPw ? 'text' : 'password'}
                name="confirm"
                autoComplete="new-password"
                placeholder="再输入一次"
                value={form.confirm}
                onChange={set('confirm')}
                required
              />
            </Field>
          )}

          {tab === 'login' && !done && (
            <div className="!mt-1 text-right">
              <Link to="/reset" className="text-[11.5px] text-slate-500 hover:text-navy hover:underline">
                忘记密码？
              </Link>
            </div>
          )}

          {err && <Notice tone={done ? 'ok' : 'error'}>{err}</Notice>}
          {!err && done && <Notice tone="ok">{done}</Notice>}

          <Button type="submit" disabled={busy} className="mt-1 w-full justify-center">
            {busy
              ? tab === 'login' ? '登录中…' : '注册中…'
              : tab === 'login' ? '登录' : '注册并登录'}
          </Button>
        </form>

        <div className="mt-4 border-t border-line pt-3 text-[11.5px] leading-6 text-slate-400">
          {tab === 'register' ? (
            <>
              注册后，本机已有的收藏、待办与提问记录会归到这个账号下。
              密码以加盐哈希存储，服务端不保存明文。
            </>
          ) : (
            <>
              密码以加盐哈希存储，服务端不保存明文。
              <Link to="/reset" className="ml-1 text-slate-500 hover:text-navy hover:underline">
                忘记密码可以用邮箱重置
              </Link>
              。
            </>
          )}
        </div>
      </div>

      <p className="mt-4 text-center text-[12px] text-slate-400">
        <Link to="/" className="hover:text-navy">先随便看看，稍后登录</Link>
      </p>
    </div>
  );
}
