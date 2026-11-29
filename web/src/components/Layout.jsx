import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { IconMenu, IconClose } from './Icons.jsx';

const NAV = [
  { to: '/', label: '首页', end: true },
  { to: '/match', label: '职位匹配' },
  { to: '/policy', label: '政策解读' },
  { to: '/timeline', label: '时间线' },
  { to: '/blog', label: '博客交流' },
  { to: '/sources', label: '数据来源' },
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();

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

          <Link
            to="/match"
            className="ml-auto hidden h-8 items-center rounded-md bg-navy px-3.5 text-[13px] font-medium text-white hover:bg-navy-dark lg:ml-3 lg:inline-flex"
          >
            开始匹配
          </Link>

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
          </div>
          <p className="text-slate-400">AI 解读仅供参考，以官方原文为准</p>
        </div>
      </footer>
    </div>
  );
}
