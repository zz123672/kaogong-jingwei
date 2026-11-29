import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

const NAV = [
  { to: '/', label: '首页', end: true },
  { to: '/positions', label: '职位检索' },
  { to: '/cutoffs', label: '合格线' },
  { to: '/timeline', label: '时间线' },
  { to: '/chat', label: '政策问答' },
  { to: '/match', label: '我的匹配' },
  { to: '/favorites', label: '收藏与状态' },
  { to: '/blog', label: '交流区' },
];

const MORE = [
  { to: '/changelog', label: '更新日志 (v1–v3)' },
  { to: '/sources', label: '数据来源说明' },
  { to: '/feedback', label: '我的反馈' },
  { to: '/admin', label: '反馈后台' },
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const isUgc = loc.pathname.startsWith('/blog');

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <Link to="/" className="flex items-center gap-2" onClick={() => setOpen(false)}>
            <span className="grid h-7 w-7 place-items-center rounded-md bg-brand-600 text-[13px] font-bold text-white">考</span>
            <span className="text-[15px] font-semibold tracking-tight">考公信息助手</span>
            <span className="hidden text-[11px] text-slate-400 sm:inline">国考为主 · 已收录省份省考扩展</span>
          </Link>

          <nav className="ml-auto hidden items-center gap-0.5 lg:flex">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
            <div className="group relative">
              <button className="rounded-md px-2.5 py-1.5 text-[13px] font-medium text-slate-600 hover:bg-slate-100">
                更多 ▾
              </button>
              <div className="invisible absolute right-0 top-full w-44 rounded-lg border border-slate-200 bg-white p-1 opacity-0 shadow-lg transition-all group-hover:visible group-hover:opacity-100">
                {MORE.map((m) => (
                  <NavLink key={m.to} to={m.to} className="block rounded-md px-2.5 py-1.5 text-[13px] text-slate-600 hover:bg-slate-100">
                    {m.label}
                  </NavLink>
                ))}
              </div>
            </div>
          </nav>

          <button
            className="ml-auto rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="菜单"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M3 6h18M3 12h18M3 18h18" />}
            </svg>
          </button>
        </div>

        {open && (
          <div className="border-t border-slate-200 bg-white px-4 py-2 lg:hidden">
            <div className="grid grid-cols-2 gap-1">
              {[...NAV, ...MORE].map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `rounded-md px-2.5 py-2 text-[13px] ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600'}`
                  }
                >
                  {n.label}
                </NavLink>
              ))}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:py-7">
        {isUgc && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] leading-6 text-amber-900">
            <span className="mt-0.5 inline-flex shrink-0 items-center rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">非官方</span>
            <span>你正在「用户交流区」。本区内容全部由用户发布，非官方信息，不构成报考建议。</span>
          </div>
        )}
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 text-[12px] leading-6 text-slate-500">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-medium text-slate-700">考公信息助手</span>
            <Link to="/sources" className="hover:text-brand-700">数据来源说明</Link>
            <Link to="/changelog" className="hover:text-brand-700">更新日志</Link>
            <Link to="/feedback" className="hover:text-brand-700">我的反馈</Link>
            <Link to="/admin" className="hover:text-brand-700">反馈后台</Link>
          </div>
          <p className="mt-2">
            本站为「已收录范围」型工具，不承诺全国全量。官方信息均标注来源链接与采集日期；未收录的数据会明确显示「暂未覆盖」。
            AI 解读由后端强制附带官方原文出处，「仅供参考，以原文为准」。
          </p>
          <p className="mt-1 text-slate-400">
            本产品与中共中央组织部、国家公务员局及各省公务员局无隶属关系。最终以官方发布为准。
          </p>
        </div>
      </footer>
    </div>
  );
}
