import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { IconMenu, IconClose } from './Icons.jsx';
import { useAuth, displayName } from '../lib/auth.jsx';

const NAV = [
  { to: '/', label: '首页', end: true },
  { to: '/match', label: '职位匹配' },
  { to: '/policy', label: '政策解读' },
  { to: '/timeline', label: '时间线' },
  { to: '/blog', label: '博客交流' },
  { to: '/sources', label: '数据来源' },
];

/** 名字首字做头像，避免额外加载图片 */
function Avatar({ name }) {
  return (
    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-navy/8 text-[11px] font-medium text-navy">
      {(name || '匿').slice(0, 1)}
    </span>
  );
}

function AccountMenu() {
  const { user, isAuthed, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  const loc = useLocation();

  useEffect(() => setOpen(false), [loc.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!isAuthed) {
    return (
      <Link
        to="/login"
        className="flex h-8 items-center rounded-md border border-line px-3 text-[13px] text-slate-600 transition-colors hover:border-navy/40 hover:text-navy"
      >
        登录
      </Link>
    );
  }

  const name = displayName(user);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex h-8 items-center gap-1.5 rounded-md px-1.5 text-[13px] text-slate-700 transition-colors hover:bg-mist"
      >
        <Avatar name={name} />
        <span className="max-w-[92px] truncate">{name}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+6px)] w-[188px] overflow-hidden rounded-md border border-line bg-white py-1 shadow-card"
        >
          <div className="border-b border-line px-3 py-2">
            <div className="truncate text-[12.5px] font-medium text-ink">{name}</div>
            <div className="mt-0.5 truncate text-[11px] text-slate-400">{user.email}</div>
          </div>
          <Link to="/favorites" className="block px-3 py-2 text-[13px] text-slate-600 hover:bg-mist hover:text-navy">
            我的收藏
          </Link>
          <Link to="/feedback" className="block px-3 py-2 text-[13px] text-slate-600 hover:bg-mist hover:text-navy">
            我的反馈
          </Link>
          <Link to="/login" className="block px-3 py-2 text-[13px] text-slate-600 hover:bg-mist hover:text-navy">
            账号与登录
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await logout();
                setOpen(false);
              } finally {
                setBusy(false);
              }
            }}
            className="block w-full border-t border-line px-3 py-2 text-left text-[13px] text-slate-500 hover:bg-mist hover:text-navy disabled:opacity-60"
          >
            {busy ? '退出中…' : '退出登录'}
          </button>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const { isAuthed, user } = useAuth();

  useEffect(() => {
    setOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [loc.pathname]);

  return (
    <div className="flex min-h-full flex-col">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-page items-center gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-baseline gap-2">
            <span className="text-[17px] font-semibold tracking-tight text-navy">公考经纬</span>
            <span className="hidden text-[11px] text-slate-400 sm:inline">国考信息助手</span>
          </Link>

          <nav className="ml-auto hidden items-center gap-1 lg:flex">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `rounded-md px-3 py-1.5 text-[13.5px] transition-colors ${
                    isActive ? 'bg-navy-50 font-medium text-navy' : 'text-slate-600 hover:text-navy'
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-3 hidden items-center gap-2 lg:flex">
            <Link
              to="/match"
              className="flex h-8 items-center rounded-md bg-navy px-3.5 text-[13px] font-medium text-white hover:bg-navy-dark"
            >
              开始匹配
            </Link>
            <AccountMenu />
          </div>

          <button
            className="ml-auto rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? '关闭菜单' : '打开菜单'}
            aria-expanded={open}
          >
            {open ? <IconClose /> : <IconMenu />}
          </button>
        </div>

        {open && (
          <div className="border-t border-line bg-white px-4 pb-3 pt-2 lg:hidden">
            <div className="grid grid-cols-2 gap-1">
              {NAV.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  className={({ isActive }) =>
                    `rounded-md px-3 py-2 text-[13.5px] ${isActive ? 'bg-navy-50 font-medium text-navy' : 'text-slate-600'}`
                  }
                >
                  {n.label}
                </NavLink>
              ))}
            </div>
            <Link
              to="/match"
              className="mt-2 flex h-9 items-center justify-center rounded-md bg-navy text-[13.5px] font-medium text-white"
            >
              开始匹配
            </Link>
            <Link
              to="/login"
              className="mt-2 flex h-9 items-center justify-center gap-2 rounded-md border border-line text-[13.5px] text-slate-700"
            >
              {isAuthed ? (
                <>
                  <Avatar name={displayName(user)} />
                  <span className="max-w-[140px] truncate">{displayName(user)}</span>
                </>
              ) : (
                '登录 / 注册'
              )}
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1 pt-14">
        <div className="mx-auto w-full max-w-page px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </div>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-page flex-col gap-2 px-4 py-5 text-[12px] leading-6 text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-medium text-slate-700">公考经纬</span>
            <Link to="/sources" className="hover:text-navy">数据来源说明</Link>
            <Link to="/changelog" className="hover:text-navy">更新日志</Link>
            <Link to="/feedback" className="hover:text-navy">反馈入口</Link>
            <Link to="/settings" className="hover:text-navy">AI 设置</Link>
          </div>
          <p className="text-slate-400">AI 解读仅供参考，以官方原文为准</p>
        </div>
      </footer>
    </div>
  );
}
