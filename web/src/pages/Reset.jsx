import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { Field, Input, Button } from '../components/ui.jsx';
import { IconCheck, IconInfo } from '../components/Icons.jsx';

function Notice({ tone = 'error', children }) {
  const map = {
    error: 'border-red-200 bg-red-50 text-red-700',
    ok: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    info: 'border-line bg-mist text-slate-600',
  };
  return (
    <div className={`rounded-md border px-3 py-2 text-[12.5px] leading-6 ${map[tone]}`}>{children}</div>
  );
}

function PasswordInput({ value, onChange, placeholder, autoComplete, show, onToggle, name }) {
  return (
    <div className="relative">
      <Input
        type={show ? 'text' : 'password'}
        name={name}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="pr-14"
        required
      />
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={show}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-1.5 py-0.5 text-[11.5px] text-slate-400 hover:bg-slate-100 hover:text-navy"
      >
        {show ? '隐藏' : '显示'}
      </button>
    </div>
  );
}

/** 把服务端返回的绝对链接转成站内路由，避免预览时整页刷新 */
function toInternal(link) {
  try {
    const u = new URL(link);
    return u.pathname + u.search;
  } catch {
    return link;
  }
}

export default function Reset() {
  const { forgotPassword, checkResetToken, resetPassword } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';

  // request（填邮箱）→ sent（已发信）→ reset（设置新密码）→ done / invalid
  const [step, setStep] = useState(token ? 'checking' : 'request');
  const [email, setEmail] = useState('');
  const [masked, setMasked] = useState('');
  const [info, setInfo] = useState(null);
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  /* 带 token 进来：先问服务端这条链接还有没有效，别让用户白填一遍密码 */
  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    setStep('checking');
    setErr(null);
    (async () => {
      try {
        const d = await checkResetToken(token);
        if (!alive) return;
        if (d.valid) {
          setMasked(d.email || '');
          setStep('reset');
        } else {
          setStep('invalid');
        }
      } catch (e) {
        if (!alive) return;
        setErr(e.message || '链接校验失败');
        setStep('invalid');
      }
    })();
    return () => {
      alive = false;
    };
  }, [token, checkResetToken]);

  const set = (k) => (e) => {
    setErr(null);
    setForm((f) => ({ ...f, [k]: e.target.value }));
  };

  function restart() {
    setErr(null);
    setInfo(null);
    setForm({ password: '', confirm: '' });
    setStep('request');
    if (token) nav('/reset', { replace: true });
  }

  async function onRequest(e) {
    e.preventDefault();
    setErr(null);
    const mail = email.trim();
    if (!mail.includes('@')) return setErr('请填写正确的邮箱地址');

    setBusy(true);
    try {
      const d = await forgotPassword(mail);
      setInfo(d);
      setStep('sent');
    } catch (e2) {
      setErr(e2.message || '提交失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  }

  async function onReset(e) {
    e.preventDefault();
    setErr(null);
    if (form.password.length < 8) return setErr('密码至少 8 位');
    if (form.password !== form.confirm) return setErr('两次输入的密码不一致');

    setBusy(true);
    try {
      await resetPassword(token, form.password);
      setStep('done');
      setTimeout(() => nav('/', { replace: true }), 900);
    } catch (e2) {
      setErr(e2.message || '重置失败，请稍后重试');
      if (String(e2.message || '').includes('链接')) setStep('invalid');
    } finally {
      setBusy(false);
    }
  }

  const SUBTITLE = {
    request: '填写注册邮箱，我们会发一条一次性重置链接给你',
    sent: '链接 30 分钟内有效，打开后即可设置新密码',
    reset: '设置新密码后会自动登录，其它设备需要重新登录',
    done: '设置新密码后会自动登录，其它设备需要重新登录',
    invalid: '这条链接已经失效，重新申请一条即可',
    checking: '正在校验链接是否还有效',
  };

  const shell = (children) => (
    <div className="mx-auto max-w-[440px] py-8 sm:py-14">
      <div className="text-center">
        <h1 className="text-[22px] font-semibold tracking-tight text-navy sm:text-[24px]">找回密码</h1>
        <p className="mt-2 text-[12.5px] leading-6 text-slate-500">{SUBTITLE[step]}</p>
      </div>
      <div className="mt-6 rounded-lg border border-line bg-white p-5 sm:p-6">{children}</div>
      <p className="mt-4 text-center text-[12px] text-slate-400">
        <Link to="/login" className="hover:text-navy">返回登录</Link>
      </p>
    </div>
  );

  /* ---------- 校验中 ---------- */
  if (step === 'checking') {
    return shell(
      <div className="flex items-center gap-2 py-6 text-[13px] text-slate-400">
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-transparent" />
        正在校验链接…
      </div>
    );
  }

  /* ---------- 链接无效 ---------- */
  if (step === 'invalid') {
    return shell(
      <>
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12.5px] leading-6 text-amber-800">
          链接无效或已过期。重置链接有效期 30 分钟且只能使用一次，重新申请一条即可。
        </div>
        {err && <div className="mt-2"><Notice>{err}</Notice></div>}
        <Button className="mt-4 w-full justify-center" size="lg" onClick={restart}>
          重新申请重置链接
        </Button>
      </>
    );
  }

  /* ---------- 已提交申请 ---------- */
  if (step === 'sent') {
    return shell(
      <>
        <div className="flex items-center gap-2 text-[13px] text-emerald-600">
          <IconCheck size={15} />
          申请已提交
        </div>
        <p className="mt-2 text-[13px] leading-6 text-slate-600">{info?.message}</p>

        {info?.previewLink && (
          <div className="mt-4 rounded-md border border-line bg-mist px-3 py-2.5 text-[12px] leading-6 text-slate-600">
            <div className="mb-1 flex items-center gap-1.5 font-medium text-slate-700">
              <IconInfo size={14} />
              本地未配置邮件服务（SMTP）
            </div>
            链接已生成，点下面按钮可直接设置新密码。部署时在 <code className="rounded bg-white px-1">.env</code> 里填好
            SMTP 配置，就会真的发到邮箱。
          </div>
        )}

        <div className="mt-4 space-y-2">
          {info?.previewLink && (
            <Button
              size="lg"
              className="w-full justify-center"
              onClick={() => {
                nav(toInternal(info.previewLink));
              }}
            >
              打开重置链接
            </Button>
          )}
          <Button variant="outline" size="lg" className="w-full justify-center" onClick={restart}>
            换个邮箱重新申请
          </Button>
        </div>
      </>
    );
  }

  /* ---------- 设置新密码 ---------- */
  if (step === 'reset') {
    return shell(
      <>
        {masked && (
          <p className="mb-4 text-[12.5px] leading-6 text-slate-500">
            正在为 <span className="font-medium text-slate-700">{masked}</span> 设置新密码
          </p>
        )}
        <form onSubmit={onReset} className="space-y-3.5" noValidate>
          <Field label="新密码" hint="至少 8 位，建议字母加数字">
            <PasswordInput
              name="password"
              autoComplete="new-password"
              placeholder="设置新密码"
              value={form.password}
              onChange={set('password')}
              show={showPw}
              onToggle={() => setShowPw((v) => !v)}
            />
          </Field>
          <Field label="确认新密码">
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

          {err && <Notice>{err}</Notice>}

          <Button type="submit" size="lg" disabled={busy} className="mt-1 w-full justify-center">
            {busy ? '提交中…' : '保存新密码并登录'}
          </Button>
        </form>
      </>
    );
  }

  /* ---------- 重置成功 ---------- */
  if (step === 'done') {
    return shell(
      <>
        <div className="flex items-center gap-2 text-[13px] text-emerald-600">
          <IconCheck size={15} />
          密码已更新
        </div>
        <p className="mt-2 text-[13px] leading-6 text-slate-600">
          已自动登录，稍后回到首页。其它设备上的旧登录状态已失效，需要用新密码重新登录。
        </p>
        <Link
          to="/"
          className="mt-4 flex h-10 items-center justify-center rounded-md bg-navy text-[14px] text-white hover:bg-navy-dark"
        >
          现在就去首页
        </Link>
      </>
    );
  }

  /* ---------- 填邮箱 ---------- */
  return shell(
    <>
      <form onSubmit={onRequest} className="space-y-3.5" noValidate>
        <Field label="注册邮箱">
          <Input
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setErr(null);
              setEmail(e.target.value);
            }}
            required
          />
        </Field>

        {err && <Notice>{err}</Notice>}

        <Button type="submit" size="lg" disabled={busy} className="mt-1 w-full justify-center">
          {busy ? '发送中…' : '发送重置链接'}
        </Button>
      </form>

      <div className="mt-4 border-t border-line pt-3 text-[11.5px] leading-6 text-slate-400">
        链接 30 分钟内有效，只能使用一次。没收到请检查邮箱地址是否与注册时一致，或稍后再试。
      </div>
    </>
  );
}
